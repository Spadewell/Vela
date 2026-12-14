# Vela

Vela is a mobile app for suite-based beauty salons, where every provider runs an independent business under one roof. The first client is a luxury nail collective.

## What's in here

| Path | What it is |
| --- | --- |
| `apps/mobile` | The client and provider app (Expo, React Native, TypeScript, Expo Router) |
| `apps/admin` | Salon owner web dashboard (coming in sprint 2) |
| `supabase/migrations` | Database schema as SQL migrations |
| `supabase/functions` | Server code (Supabase Edge Functions): Stripe webhooks, deposits, reminders |
| `packages/` | Shared TypeScript code, such as types generated from the database |
| `docs/` | Architecture notes and decision records |

## Get started

Follow [docs/SETUP.md](docs/SETUP.md) to create the free Supabase project, connect Stripe in test mode and run the app on your phone.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.
