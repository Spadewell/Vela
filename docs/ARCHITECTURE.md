# Vela architecture

## Shape

Vela is a monolith: one database, one backend project and one mobile app. The backend is Supabase (Postgres, Auth, Storage, Edge Functions). Most reads and writes go straight from the app to Postgres, protected by Row Level Security (RLS) policies. Logic that needs secrets or must be trusted (payments, webhooks, scheduled reminders) runs in Edge Functions.

```
 Expo app (clients, providers)        Admin web dashboard (salon owner)
            \                                /
             \---- Supabase client SDK -----/
                          |
          Supabase: Postgres + RLS, Auth, Storage
                          |
               Edge Functions (TypeScript)
                 |                    |
            Stripe Connect        Expo push / Resend email
```

## Feature modules

Each feature owns its tables, its folder in the app and its functions. These are the seams if Vela is ever split up.

| Module | Owns | Sprint |
| --- | --- | --- |
| Catalog | services, categories, add-ons, packages, provider pricing and durations | 1 |
| Providers | provider profiles, specialties, portfolio, reviews | 1 |
| Booking | availability, appointments, deposits, cancellations, waitlist, reminders | 1 |
| Suites | suites, rental applications, onboarding, leases, rent | 2 |
| Commerce | products, inventory, orders, returns | 3 |

## Roles

- **client**: browses, books and pays deposits.
- **provider**: an independent professional renting a suite; manages their services, hours and appointments.
- **admin**: the salon owner; manages suites, applications, rent and retail from the web dashboard.

## Money

- Clients pay providers directly. Each provider has their own Stripe account, connected to Vela through Stripe Connect. Deposits are direct charges on the provider's account.
- Deposit is 20% of the booking total by default (configurable).
- Provider Stripe accounts are created with `fees.payer = account`, so Stripe bills each provider for their own payment fees and Vela pays no Connect platform fees.
- An unpaid booking holds its slot for 15 minutes. The webhook confirms it when the deposit lands, and refunds automatically if the slot is gone.
- Suite rent is paid by providers to the salon's own Stripe account (sprint 2).

## Smart features

Recommendations, matching, upsells and alternatives start as rule-based scoring in SQL and TypeScript. An LLM can be added later for free-text Q&A about providers.

## Cost

Everything starts on free tiers: Supabase free plan, Expo Go for testing, Expo push notifications, Resend email. Stripe charges only per transaction.

## Decisions

See [decisions/](decisions/).
