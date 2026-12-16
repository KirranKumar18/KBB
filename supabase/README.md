# KB Beverages shared inventory

The app uses Supabase as the inventory source of truth. SQLite stores a snapshot for fast reads; inventory writes require an internet connection. Purchases, sales, stock adjustments, item definitions, case conversions and production reminders are shared. Receivables and generated report archives are still device-local.

## Configure the project

1. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the same active project for web and phone builds. Use the public publishable/anon key, never a service-role key.
2. Apply `migrations/20261216140420_shared_inventory.sql`, followed by `migrations/20261216155145_production_reminders.sql`, in the project's SQL Editor, or link the Supabase CLI and run `supabase db push`. It works with a fresh project or the existing schema. Do not rerun the old root `supabase_schema.sql`, which installs permissive legacy policies.
3. Create the owner's account through Supabase Auth or app registration. In the SQL Editor, assign the owner role to the intended account using its Auth UUID:

   ```sql
   insert into public.user_profiles (id, email, role, active)
   select id, email, 'boss', true from auth.users
   where id = 'REPLACE_WITH_OWNER_AUTH_UUID'::uuid
   on conflict (id) do update set role = 'boss', active = true;
   ```

4. Staff register using real accounts. The owner approves managers in **Settings → Staff access**. New accounts cannot grant themselves access. Existing profiles retain their roles and active access when migrating; review those profiles in the SQL Editor if the legacy app allowed untrusted registration.
5. Sign in on the owner's original device and use **Settings → Import device inventory** once, before entering transactions in the cloud. Import preserves the original database and refuses to merge into an existing shared ledger. Backups remain available in Settings.

Restart/rebuild after changing Expo public environment variables. Native builds need the new Reanimated, Worklets and Crypto dependencies. Instant owner and manager demo login stays enabled during development. Demo changes remain device-local. Set `EXPO_PUBLIC_ENABLE_DEMO=false` when demo access is ready to be retired.

## Synchronization behavior

All inventory mutations use authenticated RPCs with centrally allocated IDs and atomic stock checks. Persisted request UUIDs prevent duplicate transactions when a response is lost and a save is retried. Realtime watches the inventory revision row and refreshes the whole local snapshot after a committed transaction. Foreground resume, reconnect and a 30-second fallback reconcile missed events.

The migration enables the revision table in `supabase_realtime`. RLS limits reads to approved staff; direct client writes are revoked. Old app versions using local writes must be updated to participate in shared inventory. During connection failures, the app shows a warning and keeps saved form entries on failed saves; it does not queue offline inventory changes silently.

## Connected project

The KBB project (`vieieyvownivbizugonj`) is active. The `shared_inventory` migration was applied on 16 December 2026 as version `20261216140420`. The configured app URL and public key match the project, and the revision table is enabled for Realtime. Existing accounts and ledger records were retained. Shared inventory is ready for testing with the updated app; older builds still need to be updated.

Production reminders were applied as migration `20261216155145`. Plans contain the customer, production date, supply date, cases by bottle size and optional delivery notes. Plans do not reserve stock or record conversions/sales. Marking a plan supplied or cancelling it removes its active reminder.
