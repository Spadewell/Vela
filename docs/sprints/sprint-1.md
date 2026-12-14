# Sprint 1: the client booking path

Status: built, approved by Tolu on 2026-12-14. Not yet run against a real Supabase project.

Goal: a client can sign up, browse services and providers, pick a time and pay a 20% deposit. A provider can set their services, hours and see their bookings.

1. **Supabase project and schema.** Tables: profiles (role), providers, specialties, service_categories, services, provider_services (price, duration), add_ons, packages, availability_rules, time_off, appointments, appointment_items, deposits. RLS policies for each role. Seed data for the salon.
2. **Auth.** Email and password sign-up with role, plus sign-in and sign-out in the app.
3. **Service catalog.** Browse by category, service detail with price range and duration, quote builder that totals services plus add-ons and estimates duration, starter packages.
4. **Provider directory.** List and profiles, filter by specialty, simple rule-based "recommended for you" and "similar providers".
5. **Booking engine.** Open-slot calculation from provider hours minus booked time and time off, booking flow, cancellation, and "next available with another provider" when someone is full.
6. **Deposits.** Stripe Connect onboarding for providers (Standard-style accounts that pay their own Stripe fees), 20% deposit as a direct charge, webhook to confirm the appointment. Stripe test mode only.
7. **Reminders.** Push notification 24 hours before an appointment, via a scheduled Edge Function.

Out of sprint 1: waitlist auto-fill for cancellations, follow-ups, reviews, the admin dashboard, suites, retail.
