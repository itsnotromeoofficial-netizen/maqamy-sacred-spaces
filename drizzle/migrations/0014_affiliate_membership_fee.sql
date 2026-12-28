-- Affiliates pay a one-time RM100 fee after approval; it gives 3 years of membership.
-- A link only works (and earns) while the affiliate is active and the membership is current.

alter table public.affiliates add column if not exists membership_until timestamptz;
alter table public.affiliates add column if not exists fee_paid_at timestamptz;
alter table public.affiliates add column if not exists fee_session_id text;
alter table public.affiliates add column if not exists fee_environment text check (fee_environment in ('sandbox', 'live'));

-- Affiliates approved before the fee existed keep working for 3 years from today.
update public.affiliates set membership_until = now() + interval '3 years'
where membership_until is null and status in ('active', 'paused');

create or replace function public.affiliate_resolve(_code text)
returns public.affiliates language sql stable security definer set search_path = public as $$
  select a.* from affiliates a
  where a.status = 'active' and a.membership_until > now() and (
    a.code = upper(trim(_code))
    or a.id = (select o.affiliate_id from affiliate_old_codes o where o.code = upper(trim(_code)) and o.valid_until > now())
  )
  limit 1;
$$;

create or replace function public.order_credit_introducer(_order uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare o public.orders; aff public.affiliates;
begin
  select * into o from orders where id = _order for update;
  if o.id is null or o.affiliate_id is not null then return o.affiliate_id; end if;
  select a.* into aff from affiliate_referrals r join affiliates a on a.id = r.affiliate_id
  where r.user_id = o.user_id and r.created_at > now() - interval '12 months'
    and a.status = 'active' and a.membership_until > now() and a.user_id <> o.user_id;
  if aff.id is null then return null; end if;
  update orders set affiliate_id = aff.id, affiliate_code = aff.code where id = o.id;
  return aff.id;
end $$;

-- Payment server: bind a fee checkout session to the signed-in, approved affiliate.
create or replace function public.affiliate_bind_fee(_user uuid, _session text, _env text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update affiliates set fee_session_id = _session, fee_environment = _env
  where user_id = _user and status = 'active';
  if not found then raise exception 'Only approved affiliates can pay the joining fee.'; end if;
end $$;

-- Payment webhook: the fee was paid; add 3 years from today or from the current end, whichever is later.
create or replace function public.affiliate_fee_paid(_session text, _env text, _user uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare a public.affiliates; until timestamptz;
begin
  select * into a from affiliates where fee_session_id = _session and fee_environment = _env and user_id = _user for update;
  if a.id is null then raise exception 'Fee payment does not match an affiliate.'; end if;
  if a.fee_paid_at is not null and a.fee_session_id = _session and a.membership_until > a.fee_paid_at then return a.membership_until; end if;
  until := greatest(now(), coalesce(a.membership_until, now())) + interval '3 years';
  update affiliates set fee_paid_at = now(), membership_until = until where id = a.id;
  return until;
end $$;

revoke all on function public.affiliate_bind_fee(uuid, text, text) from public, anon, authenticated;
revoke all on function public.affiliate_fee_paid(text, text, uuid) from public, anon, authenticated;
grant execute on function public.affiliate_bind_fee(uuid, text, text) to service_role;
grant execute on function public.affiliate_fee_paid(text, text, uuid) to service_role;
grant execute on function public.affiliate_resolve(text) to service_role;
grant execute on function public.order_credit_introducer(uuid) to service_role;
