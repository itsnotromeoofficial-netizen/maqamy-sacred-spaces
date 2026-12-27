-- MAQAMY affiliate system: registration, admin approval, referral links/codes,
-- order discounts, commissions (pending -> approved -> paid), payouts and
-- monthly reporting. Money is stored in whole ringgit, like orders.total.

-- 1. Affiliates ---------------------------------------------------------------
create table if not exists public.affiliates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{3,16}$'),
  full_name text not null check (char_length(full_name) between 2 and 100),
  email text not null,
  phone text not null check (char_length(phone) between 6 and 30),
  social_handle text not null default '' check (char_length(social_handle) <= 200),
  promotion_plan text not null default '' check (char_length(promotion_plan) <= 1000),
  status text not null default 'applied' check (status in ('applied', 'active', 'paused', 'rejected')),
  commission_rate numeric(5,2) not null default 10 check (commission_rate >= 0 and commission_rate <= 50),
  customer_discount numeric(5,2) not null default 10 check (customer_discount >= 0 and customer_discount <= 50),
  bank_name text not null default '' check (char_length(bank_name) <= 80),
  bank_account_name text not null default '' check (char_length(bank_account_name) <= 120),
  bank_account_number text not null default '' check (bank_account_number ~ '^[0-9 -]{0,30}$'),
  admin_note text not null default '' check (char_length(admin_note) <= 500),
  approved_at timestamptz,
  approved_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.affiliates enable row level security;
drop policy if exists "Affiliates read own row" on public.affiliates;
create policy "Affiliates read own row" on public.affiliates for select to authenticated using (user_id = auth.uid());

-- 2. Link taps (one row per device per day, counted by the browser) ----------
create table if not exists public.affiliate_clicks (
  id bigint generated always as identity primary key,
  affiliate_id uuid not null references public.affiliates(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists affiliate_clicks_affiliate_time on public.affiliate_clicks (affiliate_id, created_at);
alter table public.affiliate_clicks enable row level security;

-- 3. Orders remember who referred them ---------------------------------------
alter table public.orders add column if not exists affiliate_id uuid references public.affiliates(id) on delete set null;
alter table public.orders add column if not exists affiliate_code text;
alter table public.orders add column if not exists discount_amount integer not null default 0 check (discount_amount >= 0);
alter table public.orders add column if not exists delivered_at timestamptz;

-- 4. Payouts and commissions -------------------------------------------------
create table if not exists public.affiliate_payouts (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references public.affiliates(id) on delete cascade,
  amount integer not null check (amount > 0),
  reference text not null default '' check (char_length(reference) <= 120),
  paid_by text not null default '',
  paid_at timestamptz not null default now()
);
alter table public.affiliate_payouts enable row level security;
drop policy if exists "Affiliates read own payouts" on public.affiliate_payouts;
create policy "Affiliates read own payouts" on public.affiliate_payouts for select to authenticated
  using (affiliate_id in (select id from public.affiliates where user_id = auth.uid()));

create table if not exists public.affiliate_commissions (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references public.affiliates(id) on delete cascade,
  order_id uuid unique references public.orders(id) on delete set null,
  order_number text not null,
  item_summary text not null default '',
  base_amount integer not null check (base_amount >= 0),
  rate numeric(5,2) not null,
  amount integer not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'void')),
  void_reason text,
  payout_id uuid references public.affiliate_payouts(id) on delete set null,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  paid_at timestamptz
);
create index if not exists affiliate_commissions_affiliate on public.affiliate_commissions (affiliate_id, created_at desc);
alter table public.affiliate_commissions enable row level security;
drop policy if exists "Affiliates read own commissions" on public.affiliate_commissions;
create policy "Affiliates read own commissions" on public.affiliate_commissions for select to authenticated
  using (affiliate_id in (select id from public.affiliates where user_id = auth.uid()));

-- 5. Functions ---------------------------------------------------------------

-- Pending commissions become approved 14 days after delivery.
create or replace function public.affiliate_release_due()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update affiliate_commissions c set status = 'approved', approved_at = now()
  from orders o
  where c.order_id = o.id and c.status = 'pending'
    and o.delivered_at is not null and o.delivered_at <= now() - interval '14 days';
  get diagnostics n = row_count;
  return n;
end $$;

-- Public: is this code a live affiliate, and what discount does it give?
create or replace function public.affiliate_public(_code text)
returns table (code text, customer_discount numeric) language sql stable security definer set search_path = public as $$
  select a.code, a.customer_discount from affiliates a
  where a.code = upper(trim(_code)) and a.status = 'active' limit 1;
$$;

-- Public: count one link tap (the browser sends at most one per device per day).
create or replace function public.affiliate_track_click(_code text)
returns void language plpgsql security definer set search_path = public as $$
declare aff uuid;
begin
  select id into aff from affiliates where code = upper(trim(_code)) and status = 'active';
  if aff is null then return; end if;
  -- Cap noise: at most 20,000 taps per affiliate per day.
  if (select count(*) from affiliate_clicks where affiliate_id = aff and created_at > now() - interval '1 day') >= 20000 then return; end if;
  insert into affiliate_clicks (affiliate_id) values (aff);
end $$;

-- Signed-in customer applies to become an affiliate. Admin approval is required.
create or replace function public.affiliate_register(_full_name text, _phone text, _social text, _plan text, _code text)
returns public.affiliates language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mail text; wanted text := upper(trim(_code)); row public.affiliates;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  if exists (select 1 from affiliates where user_id = me) then raise exception 'You have already applied.'; end if;
  if wanted !~ '^[A-Z0-9]{3,16}$' then raise exception 'Choose a code of 3 to 16 letters or numbers.'; end if;
  if exists (select 1 from affiliates where code = wanted) then raise exception 'That code is taken. Please choose another.'; end if;
  select email into mail from auth.users where id = me;
  insert into affiliates (user_id, code, full_name, email, phone, social_handle, promotion_plan)
  values (me, wanted, trim(_full_name), coalesce(mail, ''), trim(_phone), trim(coalesce(_social, '')), trim(coalesce(_plan, '')))
  returning * into row;
  return row;
end $$;

-- Affiliate updates their own bank details.
create or replace function public.affiliate_save_bank(_bank text, _account_name text, _account_number text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  update affiliates set bank_name = trim(_bank), bank_account_name = trim(_account_name),
    bank_account_number = trim(_account_number), updated_at = now()
  where user_id = auth.uid();
  if not found then raise exception 'Affiliate account not found.'; end if;
end $$;

-- Customer attaches an affiliate code to their own unpaid order before payment.
-- Returns the discount in ringgit. An empty code removes any affiliate.
create or replace function public.attach_affiliate_to_order(_order_number text, _code text)
returns integer language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o public.orders; a public.affiliates; discount integer;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  select * into o from orders where order_number = _order_number and user_id = me for update;
  if o.id is null then raise exception 'Order not found.'; end if;
  if o.payment_status = 'paid' or o.payment_session_id is not null then raise exception 'This order is already in payment and cannot change.'; end if;
  if coalesce(trim(_code), '') = '' then
    update orders set affiliate_id = null, affiliate_code = null, discount_amount = 0 where id = o.id;
    return 0;
  end if;
  select * into a from affiliates where code = upper(trim(_code)) and status = 'active';
  if a.id is null then raise exception 'That affiliate code is not valid.'; end if;
  if a.user_id = me then raise exception 'You cannot use your own affiliate code.'; end if;
  discount := floor(o.total * a.customer_discount / 100);
  update orders set affiliate_id = a.id, affiliate_code = a.code, discount_amount = discount where id = o.id;
  return discount;
end $$;

-- Affiliate's own monthly report (month = any date inside it, Malaysia time).
create or replace function public.affiliate_monthly(_month date)
returns json language plpgsql security definer set search_path = public as $$
declare a public.affiliates; start_at timestamptz; end_at timestamptz; result json;
begin
  select * into a from affiliates where user_id = auth.uid();
  if a.id is null then raise exception 'Affiliate account not found.'; end if;
  perform affiliate_release_due();
  start_at := (date_trunc('month', _month)::timestamp) at time zone 'Asia/Kuala_Lumpur';
  end_at := ((date_trunc('month', _month) + interval '1 month')::timestamp) at time zone 'Asia/Kuala_Lumpur';
  select json_build_object(
    'taps', (select count(*) from affiliate_clicks where affiliate_id = a.id and created_at >= start_at and created_at < end_at),
    'orders', (select count(*) from affiliate_commissions where affiliate_id = a.id and status <> 'void' and created_at >= start_at and created_at < end_at),
    'sales', (select coalesce(sum(base_amount), 0) from affiliate_commissions where affiliate_id = a.id and status <> 'void' and created_at >= start_at and created_at < end_at),
    'commission', (select coalesce(sum(amount), 0) from affiliate_commissions where affiliate_id = a.id and status <> 'void' and created_at >= start_at and created_at < end_at),
    'voided', (select count(*) from affiliate_commissions where affiliate_id = a.id and status = 'void' and created_at >= start_at and created_at < end_at),
    'by_week', (select coalesce(json_agg(w order by w.week), '[]'::json) from (
        select least(4, ((extract(day from created_at at time zone 'Asia/Kuala_Lumpur')::int - 1) / 7) + 1) as week,
               sum(base_amount)::int as sales, sum(amount)::int as commission, count(*)::int as orders
        from affiliate_commissions where affiliate_id = a.id and status <> 'void' and created_at >= start_at and created_at < end_at
        group by 1) w),
    'by_item', (select coalesce(json_agg(i order by i.sales desc), '[]'::json) from (
        select item_summary as item, count(*)::int as orders, sum(base_amount)::int as sales, sum(amount)::int as commission
        from affiliate_commissions where affiliate_id = a.id and status <> 'void' and created_at >= start_at and created_at < end_at
        group by 1) i)
  ) into result;
  return result;
end $$;

-- Admin (service role only): pay every approved commission for one affiliate.
create or replace function public.affiliate_record_payout(_affiliate uuid, _reference text, _by text)
returns public.affiliate_payouts language plpgsql security definer set search_path = public as $$
declare total integer; p public.affiliate_payouts;
begin
  perform affiliate_release_due();
  select coalesce(sum(amount), 0) into total from affiliate_commissions where affiliate_id = _affiliate and status = 'approved';
  if total <= 0 then raise exception 'Nothing approved to pay.'; end if;
  insert into affiliate_payouts (affiliate_id, amount, reference, paid_by) values (_affiliate, total, coalesce(_reference, ''), coalesce(_by, ''))
  returning * into p;
  update affiliate_commissions set status = 'paid', paid_at = now(), payout_id = p.id
  where affiliate_id = _affiliate and status = 'approved';
  return p;
end $$;

-- 6. Who may call what -------------------------------------------------------
revoke all on function public.affiliate_release_due() from public, anon, authenticated;
revoke all on function public.affiliate_record_payout(uuid, text, text) from public, anon, authenticated;
grant execute on function public.affiliate_release_due() to service_role;
grant execute on function public.affiliate_record_payout(uuid, text, text) to service_role;

revoke all on function public.affiliate_public(text) from public;
revoke all on function public.affiliate_track_click(text) from public;
grant execute on function public.affiliate_public(text) to anon, authenticated;
grant execute on function public.affiliate_track_click(text) to anon, authenticated;

revoke all on function public.affiliate_register(text, text, text, text, text) from public, anon;
revoke all on function public.affiliate_save_bank(text, text, text) from public, anon;
revoke all on function public.attach_affiliate_to_order(text, text) from public, anon;
revoke all on function public.affiliate_monthly(date) from public, anon;
grant execute on function public.affiliate_register(text, text, text, text, text) to authenticated;
grant execute on function public.affiliate_save_bank(text, text, text) to authenticated;
grant execute on function public.attach_affiliate_to_order(text, text) to authenticated;
grant execute on function public.affiliate_monthly(date) to authenticated;
