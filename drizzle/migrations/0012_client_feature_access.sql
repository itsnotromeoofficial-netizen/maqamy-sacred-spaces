GRANT SELECT ON public.affiliates, public.affiliate_commissions, public.affiliate_payouts TO authenticated;
GRANT ALL ON public.affiliates, public.affiliate_clicks, public.affiliate_commissions, public.affiliate_payouts, public.vouchers, public.voucher_emails TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.affiliate_clicks_id_seq TO service_role;
CREATE INDEX IF NOT EXISTS orders_voucher_id_idx ON public.orders (voucher_id);
CREATE INDEX IF NOT EXISTS orders_affiliate_id_idx ON public.orders (affiliate_id);
CREATE INDEX IF NOT EXISTS affiliate_payouts_affiliate_id_idx ON public.affiliate_payouts (affiliate_id);
CREATE INDEX IF NOT EXISTS affiliate_commissions_payout_id_idx ON public.affiliate_commissions (payout_id);