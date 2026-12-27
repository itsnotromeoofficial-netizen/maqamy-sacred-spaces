-- MAQAMY: introducers, affiliate link-name changes and Collaborate enquiries.
--
-- 1. A customer who registers through an affiliate link (or types an introducer
--    code at sign-up) is saved once with that affiliate as introducer. For 12
--    months after registering, their paid orders credit the introducer's
--    commission, unless another affiliate's code was used on the order.
-- 2. Affiliates choose their link name. It stays for 3 months; after that they
--    may request a new one, which works only once the owner approves. The old
--    name keeps crediting them for 30 days so shared links don't break.
-- 3. Partner enquiries from the Collaborate page, seen by the owner and Sales Team.

-- 1. Introducers ---------------------------------------------------------------
create table if not exists public.affiliate_referrals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  affiliate_id uuid not null references public.affiliates(id) on delete cascade,
  code_used text not null,
  created_at timestamptz not null default now()
);
create index if not exists affiliate_referrals_affiliate on public.affiliate_referrals (affiliate_id, created_at desc);
alter table public.affiliate_referrals enable row level security;
-- No policies: read only through the functions below and the admin endpoint.

-- 2. Link names ----------------------------------------------------------------
alter table public.affiliates add column if not exists code_set_at timestamptz;
update public.affiliates set code_set_at = created_at where code_set_at is null;
alter table public.affiliates alter column code_set_at set default now();
alter table public.affiliates alter column code_set_at set not null;

create table if not exists public.affiliate_old_codes (
  code text primary key,
  affiliate_id uuid not null references public.affiliates(id) on delete cascade,
  valid_until timestamptz not null
);
alter table public.affiliate_old_codes enable row level security;

create table if not exists public.affiliate_code_requests (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references public.affiliates(id) on delete cascade,
  old_code text not null,
  new_code text not null check (new_code ~ '^[A-Z0-9]{3,16}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text
);
create unique index if not exists affiliate_code_requests_one_pending on public.affiliate_code_requests (affiliate_id) where status = 'pending';
alter table public.affiliate_code_requests enable row level security;
drop policy if exists "Affiliates read own code requests" on public.affiliate_code_requests;
create policy "Affiliates read own code requests" on public.affiliate_code_requests for select to authenticated
  using (affiliate_id in (select id from public.affiliates where user_id = auth.uid()));

-- The active affiliate behind a code: its current name, or a replaced name for 30 days.
create or replace function public.affiliate_resolve(_code text)
returns public.affiliates language sql stable security definer set search_path = public as $$
  select a.* from affiliates a
  where a.status = 'active' and (
    a.code = upper(trim(_code))
    or a.id = (select o.affiliate_id from affiliate_old_codes o where o.code = upper(trim(_code)) and o.valid_until > now())
  )
  limit 1;
$$;

-- A code is free when no voucher, affiliate or recently replaced affiliate name uses it.
create or replace function public.code_is_free(_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from vouchers where code = upper(trim(_code)))
     and not exists (select 1 from affiliates where code = upper(trim(_code)))
     and not exists (select 1 from affiliate_old_codes where code = upper(trim(_code)) and valid_until > now())
     and not exists (select 1 from affiliate_code_requests where new_code = upper(trim(_code)) and status = 'pending');
$$;

create or replace function public.affiliate_public(_code text)
returns table (code text, customer_discount numeric) language sql stable security definer set search_path = public as $$
  select a.code, a.customer_discount from affiliate_resolve(_code) a where a.id is not null;
$$;

-- First name of the affiliate behind a link, for "You were introduced by …".
create or replace function public.affiliate_intro(_code text)
returns table (code text, first_name text) language sql stable security definer set search_path = public as $$
  select a.code, split_part(trim(a.full_name), ' ', 1) from affiliate_resolve(_code) a where a.id is not null;
$$;

create or replace function public.affiliate_track_click(_code text)
returns void language plpgsql security definer set search_path = public as $$
declare aff uuid;
begin
  select id into aff from affiliate_resolve(_code);
  if aff is null then return; end if;
  if (select count(*) from affiliate_clicks where affiliate_id = aff and created_at > now() - interval '1 day') >= 20000 then return; end if;
  insert into affiliate_clicks (affiliate_id) values (aff);
end $$;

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
  select * into a from affiliate_resolve(_code);
  if a.id is null then raise exception 'That affiliate code is not valid.'; end if;
  if a.user_id = me then raise exception 'You cannot use your own affiliate code.'; end if;
  discount := floor(o.total * a.customer_discount / 100);
  update orders set affiliate_id = a.id, affiliate_code = a.code, voucher_id = null, voucher_code = null, discount_amount = discount where id = o.id;
  return discount;
end $$;

-- Save the signed-in customer's introducer once, within 7 days of registering.
create or replace function public.claim_introducer(_code text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); joined timestamptz; a public.affiliates;
begin
  if me is null or coalesce(trim(_code), '') = '' then return null; end if;
  if exists (select 1 from affiliate_referrals where user_id = me) then return null; end if;
  select created_at into joined from auth.users where id = me;
  if joined is null or joined < now() - interval '7 days' then return null; end if;
  select * into a from affiliate_resolve(_code);
  if a.id is null or a.user_id = me then return null; end if;
  insert into affiliate_referrals (user_id, affiliate_id, code_used) values (me, a.id, a.code) on conflict (user_id) do nothing;
  return a.code;
end $$;

-- The signed-in customer's introducer, for their account page.
create or replace function public.my_introducer()
returns table (first_name text, code text, since timestamptz) language sql stable security definer set search_path = public as $$
  select split_part(trim(a.full_name), ' ', 1), a.code, r.created_at
  from affiliate_referrals r join affiliates a on a.id = r.affiliate_id
  where r.user_id = auth.uid();
$$;

-- People the signed-in affiliate introduced: first name and initial only.
create or replace function public.affiliate_introduced()
returns table (member text, joined timestamptz, orders integer, commission integer, credited_until timestamptz)
language sql stable security definer set search_path = public as $$
  select
    trim(split_part(trim(coalesce(nullif(p.full_name, ''), 'Member')), ' ', 1) || ' ' ||
      coalesce(upper(left(nullif(split_part(trim(p.full_name), ' ', 2), ''), 1)) || '.', '')),
    r.created_at,
    (select count(*)::int from orders o where o.user_id = r.user_id and o.affiliate_id = r.affiliate_id and o.payment_status = 'paid'),
    (select coalesce(sum(c.amount), 0)::int from affiliate_commissions c join orders o on o.id = c.order_id
      where o.user_id = r.user_id and c.affiliate_id = r.affiliate_id and c.status <> 'void'),
    r.created_at + interval '12 months'
  from affiliate_referrals r
  left join profiles p on p.id = r.user_id
  where r.affiliate_id = (select id from affiliates where user_id = auth.uid())
  order by r.created_at desc
  limit 500;
$$;

-- On payment: an order with no affiliate code credits the customer's introducer for 12 months.
create or replace function public.order_credit_introducer(_order uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare o public.orders; aff public.affiliates;
begin
  select * into o from orders where id = _order for update;
  if o.id is null or o.affiliate_id is not null then return o.affiliate_id; end if;
  select a.* into aff from affiliate_referrals r join affiliates a on a.id = r.affiliate_id
  where r.user_id = o.user_id and r.created_at > now() - interval '12 months' and a.status = 'active' and a.user_id <> o.user_id;
  if aff.id is null then return null; end if;
  update orders set affiliate_id = aff.id, affiliate_code = aff.code where id = o.id;
  return aff.id;
end $$;

-- Affiliate asks for a new link name, 3 months after the current one was set.
create or replace function public.affiliate_request_code(_code text)
returns public.affiliate_code_requests language plpgsql security definer set search_path = public as $$
declare a public.affiliates; wanted text := upper(trim(_code)); row public.affiliate_code_requests;
begin
  select * into a from affiliates where user_id = auth.uid();
  if a.id is null or a.status not in ('active', 'paused') then raise exception 'Only approved affiliates can change their link name.'; end if;
  if now() < a.code_set_at + interval '3 months' then
    raise exception 'You can ask to change your link name from %.', to_char((a.code_set_at + interval '3 months') at time zone 'Asia/Kuala_Lumpur', 'DD Mon YYYY');
  end if;
  if wanted !~ '^[A-Z0-9]{3,16}$' then raise exception 'Use 3 to 16 letters or numbers.'; end if;
  if wanted = a.code then raise exception 'That is already your link name.'; end if;
  if exists (select 1 from affiliate_code_requests where affiliate_id = a.id and status = 'pending') then raise exception 'You already have a request waiting for approval.'; end if;
  if not code_is_free(wanted) then raise exception 'That name is taken. Please choose another.'; end if;
  insert into affiliate_code_requests (affiliate_id, old_code, new_code) values (a.id, a.code, wanted) returning * into row;
  return row;
end $$;

-- Owner approves or declines a link-name request (admin endpoint only).
create or replace function public.affiliate_decide_code(_request uuid, _approve boolean, _by text)
returns public.affiliate_code_requests language plpgsql security definer set search_path = public as $$
declare q public.affiliate_code_requests; a public.affiliates;
begin
  select * into q from affiliate_code_requests where id = _request for update;
  if q.id is null or q.status <> 'pending' then raise exception 'This request was already handled.'; end if;
  if not _approve then
    update affiliate_code_requests set status = 'declined', decided_at = now(), decided_by = _by where id = q.id returning * into q;
    return q;
  end if;
  select * into a from affiliates where id = q.affiliate_id for update;
  if exists (select 1 from vouchers where code = q.new_code) or exists (select 1 from affiliates where code = q.new_code)
     or exists (select 1 from affiliate_old_codes where code = q.new_code and valid_until > now() and affiliate_id <> a.id) then
    raise exception 'That name is now taken. Decline the request and ask for another.';
  end if;
  insert into affiliate_old_codes (code, affiliate_id, valid_until) values (a.code, a.id, now() + interval '30 days')
    on conflict (code) do update set affiliate_id = excluded.affiliate_id, valid_until = excluded.valid_until;
  delete from affiliate_old_codes where code = q.new_code;
  update affiliates set code = q.new_code, code_set_at = now(), updated_at = now() where id = a.id;
  update affiliate_code_requests set status = 'approved', decided_at = now(), decided_by = _by where id = q.id returning * into q;
  return q;
end $$;

-- 3. Collaborate enquiries -----------------------------------------------------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  partner_type text not null check (partner_type in ('designer', 'mosque', 'corporate', 'gifting')),
  full_name text not null check (char_length(full_name) between 2 and 100),
  company text not null default '' check (char_length(company) <= 120),
  email text not null check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 30),
  message text not null check (char_length(message) between 10 and 2000),
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'new' check (status in ('new', 'replied', 'closed')),
  handled_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists enquiries_created on public.enquiries (created_at desc);
alter table public.enquiries enable row level security;

create or replace function public.submit_enquiry(_type text, _name text, _company text, _email text, _phone text, _message text)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid; who text := coalesce(auth.uid()::text, lower(trim(_email)));
begin
  if not rate_limit_hit('enquiry', who, 3600, 5) then raise exception 'You have sent several enquiries. Please try again later or message us on WhatsApp.'; end if;
  insert into enquiries (partner_type, full_name, company, email, phone, message, user_id)
  values (_type, trim(_name), trim(coalesce(_company, '')), lower(trim(_email)), trim(coalesce(_phone, '')), trim(_message), auth.uid())
  returning enquiries.id into new_id;
  return new_id;
end $$;

-- Access -------------------------------------------------------------------------
revoke all on function public.affiliate_resolve(text) from public, anon, authenticated;
revoke all on function public.code_is_free(text) from public, anon, authenticated;
revoke all on function public.order_credit_introducer(uuid) from public, anon, authenticated;
revoke all on function public.affiliate_decide_code(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.claim_introducer(text) from public, anon;
revoke all on function public.my_introducer() from public, anon;
revoke all on function public.affiliate_introduced() from public, anon;
revoke all on function public.affiliate_request_code(text) from public, anon;
revoke all on function public.submit_enquiry(text, text, text, text, text, text) from public;
grant execute on function public.affiliate_public(text) to anon, authenticated;
grant execute on function public.affiliate_intro(text) to anon, authenticated;
grant execute on function public.affiliate_track_click(text) to anon, authenticated;
grant execute on function public.attach_affiliate_to_order(text, text) to authenticated;
grant execute on function public.claim_introducer(text) to authenticated;
grant execute on function public.my_introducer() to authenticated;
grant execute on function public.affiliate_introduced() to authenticated;
grant execute on function public.affiliate_request_code(text) to authenticated;
grant execute on function public.submit_enquiry(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.affiliate_resolve(text) to service_role;
grant execute on function public.code_is_free(text) to service_role;
grant execute on function public.order_credit_introducer(uuid) to service_role;
grant execute on function public.affiliate_decide_code(uuid, boolean, text) to service_role;
grant select on public.affiliate_code_requests to authenticated;
grant all on public.affiliate_referrals, public.affiliate_old_codes, public.affiliate_code_requests, public.enquiries to service_role;
