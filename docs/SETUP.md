# Setting up Vela

Everything here is free: a Supabase free project, Stripe in test mode, and Expo Go on your phone.
You need Node 20+ and a phone with the **Expo Go** app.

## 1. Supabase (database, login, server functions)

1. Create a free project at [supabase.com](https://supabase.com). Pick the US East region (closest to the salon).
2. In this repo, on the `sprint-1` branch, link the CLI to it and push the schema:
   ```bash
   git checkout sprint-1
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   npx supabase migration list   # both migrations should show under Local and Remote
   ```
   Don't create tables by hand in the dashboard first; the migrations create everything.
3. Load the demo menu: open **SQL Editor** in the Supabase dashboard, paste `supabase/seed.sql`, and run it.
   The three demo artists can't sign in; they're there so the app has something to show.
4. Copy **Project URL** and the **anon public key** from **Project Settings → API**.

## 2. Stripe (deposits), test mode only

1. Create a Stripe account and stay in **Test mode**. Turn on **Connect** (Dashboard → Connect → Get started).
2. Copy the test **secret key** (`sk_test_...`) and **publishable key** (`pk_test_...`).
3. Add a webhook: Developers → Webhooks → Add endpoint.
   - URL: `https://<your-project-ref>.supabase.co/functions/v1/stripe-webhook`
   - Listen to **Events on connected accounts**
   - Events: `payment_intent.succeeded`, `account.updated`
   - Copy its signing secret (`whsec_...`).

## 3. Server functions

```bash
cp supabase/functions/.env.example supabase/functions/.env   # then fill it in
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy
```

Schedule the reminder job: in the dashboard enable the **pg_cron** and **pg_net** extensions
(Database → Extensions), then run this in the SQL Editor with your values:

```sql
select cron.schedule('vela-send-reminders', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://<your-project-ref>.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
    body := '{}'::jsonb
  );
$$);
```

## 4. Run the app

```bash
cp .env.example apps/mobile/.env.local   # fill in the Supabase URL, anon key and Stripe publishable key
npm install
npm run mobile
```

Scan the QR code with your phone's camera (iPhone) or Expo Go (Android).

## 5. Try the whole flow

1. In the app, create an account as **An artist at the salon**.
2. In Supabase → Table Editor → `providers`, set your row's `is_approved` to true.
3. Back in the app: Account → **Set my hours**, **My services and prices**, then **Connect Stripe**.
   In test mode, Stripe's onboarding lets you fill in test details.
4. Sign out, create a second account as a client, and book yourself. Pay with card `4242 4242 4242 4242`,
   any future date and any CVC.
5. The booking flips to **Confirmed** when the webhook arrives.

To make someone the salon admin, set their `profiles.role` to `admin` in the Table Editor.

## Known limits

- Push reminders need an EAS project id (`npx eas init`, free). On Android, push only works in a
  development build, not Expo Go.
- Free Supabase projects pause after a week with no traffic. Un-pause from the dashboard.
- Cancellation refunds aren't automatic yet. That's a sprint 2 decision (refund policy).

## Database tests

The booking rules are tested against a plain local Postgres, no Docker needed:

```bash
PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run_local.sh
```
