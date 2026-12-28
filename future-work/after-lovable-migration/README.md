# After the Lovable migration

To do once we have access to the Lovable account (agreed 28 Dec 2026).

1. **Sync Lovable from GitHub `main`.** This activates migration 0013 (introducers, link-name approvals, enquiries), the affiliate dashboard additions and the affiliate name on admin orders.
2. **Google sign-in on maqamy.co.** The `/oauth-handoff` page must exist on the Lovable host; it does after the sync. Then test "Continue with Google" on maqamy.co/auth.
3. **Customer backups.** No customer data goes into this website repository.
   - Full backup straight from the Lovable Cloud database: every customer record, not only emails.
   - Owner-only "Download customer backup" button in Admin, for a copy on the laptop.
   - Nightly encrypted copy to a separate private GitHub repository (e.g. `maqamy-backups`).
   - Nightly encrypted copy to private Vercel storage.
   - Needs a GitHub key and a Vercel storage key saved as Lovable secrets.
