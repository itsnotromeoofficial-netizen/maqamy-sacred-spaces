-- MAQAMY promotion vouchers. Managed by the owner and Sales Team through the
-- admin endpoint (service role). Shoppers can only use a voucher while signed
-- in, at the cart, before checkout. A voucher can be open to all registered
-- accounts or limited to a list of account emails. One code per order: a
-- voucher replaces an affiliate code and vice versa.

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{3,16}$'),
  offer_type text not null default 'percent' check (offer_type in ('percent', 'amount')),
  offer_value integer not null check (offer_value > 0),
  applies_to text not null default 'all' check (char_length(applies_to) between 1 and 60),
  starts_on date,
  ends_on date,
  max_uses integer check (max_uses is null or max_uses > 0),
  restricted boolean not null default false,
  active boolean not null default true,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (offer_type <> 'percent' or offer_value <= 90),
  check (starts_on is null or ends_on is null or ends_on >= starts_on)
);
alter table public.vouchers enable row level security;

create table if not exists public.voucher_emails (
  voucher_id uuid not null references public.vouchers(id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and char_length(email) <= 254),
  added_by text not null default '',
  created_at timestamptz not null default now(),
  primary key (voucher_id, email)
);
alter table public.voucher_emails enable row level security;
-- No policies: shoppers never read vouchers or email lists directly.

alter table public.orders add column if not exists voucher_id uuid references public.vouchers(id) on delete set null;
alter table public.orders add column if not exists voucher_code text;

-- Why a voucher can or cannot be used by the signed-in shopper on a total.
-- Returns the discount in ringgit, or raises a plain-language reason.
create or replace function public.voucher_discount_for(_voucher public.vouchers, _items jsonb, _total integer, _user uuid)
returns integer language plpgsql stable security definer set search_path = public as $$
declare mail text; today date := (now() at time zone 'Asia/Kuala_Lumpur')::date; used integer; base integer;
begin
  if _user is null then raise exception 'Please sign in to use a voucher.'; end if;
  if not _voucher.active then raise exception 'This voucher is no longer available.'; end if;
  if _voucher.starts_on is not null and today < _voucher.starts_on then raise exception 'This voucher starts on %.', to_char(_voucher.starts_on, 'DD Mon YYYY'); end if;
  if _voucher.ends_on is not null and today > _voucher.ends_on then raise exception 'This voucher has ended.'; end if;
  if _voucher.max_uses is not null then
    select count(*) into used from orders where voucher_id = _voucher.id and payment_status = 'paid';
    if used >= _voucher.max_uses then raise exception 'This voucher has been fully used.'; end if;
  end if;
  if _voucher.restricted then
    select lower(email) into mail from auth.users where id = _user;
    if mail is null or not exists (select 1 from voucher_emails where voucher_id = _voucher.id and email = mail) then
      raise exception 'This code isn''t available for your account.';
    end if;
  end if;
  if _voucher.applies_to = 'all' then base := _total;
  else
    select coalesce(sum((i->>'unit_price')::int * coalesce((i->>'quantity')::int, 1)), 0) into base
    from jsonb_array_elements(coalesce(_items, '[]'::jsonb)) i
    where lower(i->>'collection') = lower(_voucher.applies_to);
    if base = 0 then raise exception 'This voucher is for % only.', _voucher.applies_to; end if;
  end if;
  base := least(base, _total);
  if _voucher.offer_type = 'percent' then return floor(base * _voucher.offer_value / 100.0)::int; end if;
  return least(_voucher.offer_value, base);
end $$;

-- Cart preview: check a code against the signed-in shopper's current cart.
create or replace function public.voucher_check(_code text)
returns table (code text, offer_type text, offer_value integer, applies_to text, discount integer)
language plpgsql stable security definer set search_path = public as $$
declare v public.vouchers; items jsonb; total integer;
begin
  select * into v from vouchers where vouchers.code = upper(trim(_code));
  if v.id is null then return; end if; -- not a voucher: the cart then tries affiliate codes
  select coalesce(jsonb_agg(jsonb_build_object('collection', c.collection, 'unit_price', c.unit_price, 'quantity', c.quantity)), '[]'::jsonb),
         coalesce(sum(c.unit_price * c.quantity), 0)
    into items, total from cart_items c where c.user_id = auth.uid();
  return query select v.code, v.offer_type, v.offer_value, v.applies_to, voucher_discount_for(v, items, total::int, auth.uid());
end $$;

-- Attach a voucher to the shopper's own unpaid order before payment.
create or replace function public.attach_voucher_to_order(_order_number text, _code text)
returns integer language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.orders; v public.vouchers; discount integer;
begin
  if me is null then raise exception 'Please sign in to use a voucher.'; end if;
  select * into o from orders where order_number = _order_number and user_id = me for update;
  if o.id is null then raise exception 'Order not found.'; end if;
  if o.payment_status = 'paid' or o.payment_session_id is not null then raise exception 'This order is already in payment and cannot change.'; end if;
  select * into v from vouchers where code = upper(trim(_code));
  if v.id is null then raise exception 'That voucher code is not valid.'; end if;
  discount := voucher_discount_for(v, o.items::jsonb, o.total, me);
  update orders set voucher_id = v.id, voucher_code = v.code, discount_amount = discount,
    affiliate_id = null, affiliate_code = null
  where id = o.id;
  return discount;
end $$;

-- An affiliate code replaces any voucher on the order (one code per order).
create or replace function public.attach_affiliate_to_order(_order_number text, _code text)
returns integer language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.orders; a public.affiliates; discount integer;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  select * into o from orders where order_number = _order_number and user_id = me for update;
  if o.id is null then raise exception 'Order not found.'; end if;
  if o.payment_status = 'paid' or o.payment_session_id is not null then raise exception 'This order is already in payment and cannot change.'; end if;
  if coalesce(trim(_code), '') = '' then
    update orders set affiliate_id = null, affiliate_code = null, voucher_id = null, voucher_code = null, discount_amount = 0 where id = o.id;
    return 0;
  end if;
  select * into a from affiliates where code = upper(trim(_code)) and status = 'active';
  if a.id is null then raise exception 'That affiliate code is not valid.'; end if;
  if a.user_id = me then raise exception 'You cannot use your own affiliate code.'; end if;
  discount := floor(o.total * a.customer_discount / 100);
  update orders set affiliate_id = a.id, affiliate_code = a.code, voucher_id = null, voucher_code = null, discount_amount = discount where id = o.id;
  return discount;
end $$;

-- A voucher code and an affiliate code must never be the same text.
create or replace function public.code_is_free(_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from vouchers where code = upper(trim(_code)))
     and not exists (select 1 from affiliates where code = upper(trim(_code)));
$$;

revoke all on function public.voucher_discount_for(public.vouchers, jsonb, integer, uuid) from public, anon, authenticated;
revoke all on function public.voucher_check(text) from public, anon;
revoke all on function public.attach_voucher_to_order(text, text) from public, anon;
revoke all on function public.attach_affiliate_to_order(text, text) from public, anon;
revoke all on function public.code_is_free(text) from public, anon, authenticated;
grant execute on function public.voucher_check(text) to authenticated;
grant execute on function public.attach_voucher_to_order(text, text) to authenticated;
grant execute on function public.attach_affiliate_to_order(text, text) to authenticated;
grant execute on function public.code_is_free(text) to service_role;

-- Affiliate registration must not take a voucher's code.
create or replace function public.affiliate_register(_full_name text, _phone text, _social text, _plan text, _code text)
returns public.affiliates language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mail text; wanted text := upper(trim(_code)); row public.affiliates;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  if exists (select 1 from affiliates where user_id = me) then raise exception 'You have already applied.'; end if;
  if wanted !~ '^[A-Z0-9]{3,16}$' then raise exception 'Choose a code of 3 to 16 letters or numbers.'; end if;
  if not code_is_free(wanted) then raise exception 'That code is taken. Please choose another.'; end if;
  select email into mail from auth.users where id = me;
  insert into affiliates (user_id, code, full_name, email, phone, social_handle, promotion_plan)
  values (me, wanted, trim(_full_name), coalesce(mail, ''), trim(_phone), trim(coalesce(_social, '')), trim(coalesce(_plan, '')))
  returning * into row;
  return row;
end $$;
