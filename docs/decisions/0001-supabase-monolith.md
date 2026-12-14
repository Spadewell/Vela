# 1. Supabase-first monolith instead of a custom NestJS server

Date: 2026-12-14. Status: accepted.

## Context

Vela needs auth, a relational database, file storage and a little trusted server logic (payments, webhooks, reminders). The team is relearning TypeScript and React and wants the cheapest hosting.

## Decision

Use Supabase as the whole backend. The app talks to Postgres through the Supabase SDK, protected by Row Level Security. Server-only logic lives in Supabase Edge Functions.

## Consequences

- One less service to learn, deploy and host. No free-tier server that sleeps.
- Business rules live in SQL (RLS policies, functions) plus a few Edge Functions, so learning SQL well matters.
- Free Supabase projects pause after a week with no activity. Fine for an MVP; the paid plan is the fix when there are real users.
- If the logic outgrows Edge Functions, a NestJS API can be added in front of the same database without a rewrite.
