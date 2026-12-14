-- Vela core schema: profiles, catalog, providers, booking and deposits.
-- Every table has Row Level Security on. Writes that need business rules go through
-- SECURITY DEFINER functions (create_appointment, cancel_appointment) instead of direct inserts.

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
create table public.business_settings (
  id int primary key default 1 check (id = 1),           -- single row
  business_name text not null default 'Vela',
  timezone text not null default 'America/New_York',
  deposit_percent int not null default 20 check (deposit_percent between 0 and 100),
  slot_interval_min int not null default 15 check (slot_interval_min > 0),
  pending_hold_min int not null default 15 check (pending_hold_min > 0)  -- how long an unpaid booking holds its slot
);
insert into public.business_settings (id) values (1);

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('client', 'provider', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'client',
  full_name text not null default '',
  phone text,
  avatar_url text,
  expo_push_token text,
  created_at timestamptz not null default now()
);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

create table public.service_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order int not null default 0
);

create table public.specialties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  category_id uuid references public.service_categories (id) on delete set null
);

create table public.providers (
  id uuid primary key references public.profiles (id) on delete cascade,
  business_name text not null,
  bio text not null default '',
  instagram text,
  photo_url text,
  suite_label text,                          -- e.g. "Suite 4"; managed by admin
  timezone text not null default 'America/New_York',
  is_accepting boolean not null default true,
  is_approved boolean not null default false, -- admin approves before a provider is listed
  rating_avg numeric(3, 2) not null default 0,
  rating_count int not null default 0,
  stripe_account_id text unique,
  stripe_charges_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.provider_specialties (
  provider_id uuid references public.providers (id) on delete cascade,
  specialty_id uuid references public.specialties (id) on delete cascade,
  primary key (provider_id, specialty_id)
);

-- New sign-ups get a profile. Choosing "provider" also creates an unapproved provider row.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role public.user_role := case when new.raw_user_meta_data ->> 'role' = 'provider' then 'provider' else 'client' end;
  v_name text := coalesce(new.raw_user_meta_data ->> 'full_name', '');
begin
  insert into profiles (id, role, full_name) values (new.id, v_role, v_name);
  if v_role = 'provider' then
    insert into providers (id, business_name) values (new.id, coalesce(nullif(v_name, ''), 'New provider'));
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.service_categories (id),
  name text not null,
  description text not null default '',
  base_price_cents int not null check (base_price_cents >= 0),
  base_duration_min int not null check (base_duration_min > 0),
  is_active boolean not null default true
);

-- What each provider offers, at their own price and duration.
create table public.provider_services (
  provider_id uuid references public.providers (id) on delete cascade,
  service_id uuid references public.services (id) on delete cascade,
  price_cents int not null check (price_cents >= 0),
  duration_min int not null check (duration_min > 0),
  is_active boolean not null default true,
  primary key (provider_id, service_id)
);

create table public.add_ons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price_cents int not null check (price_cents >= 0),
  duration_min int not null default 0 check (duration_min >= 0),
  category_id uuid references public.service_categories (id), -- null = fits any service
  is_active boolean not null default true
);

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  discount_percent int not null check (discount_percent between 0 and 100),
  is_active boolean not null default true
);

create table public.package_services (
  package_id uuid references public.packages (id) on delete cascade,
  service_id uuid references public.services (id) on delete cascade,
  primary key (package_id, service_id)
);

-- ---------------------------------------------------------------------------
-- Availability and booking
-- ---------------------------------------------------------------------------
create table public.availability_rules (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers (id) on delete cascade,
  weekday int not null check (weekday between 0 and 6), -- 0 = Sunday
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  check (ends_at > starts_at)
);

create type public.appointment_status as enum
  ('pending_deposit', 'confirmed', 'completed', 'cancelled', 'no_show', 'expired');

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id),
  provider_id uuid not null references public.providers (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.appointment_status not null default 'pending_deposit',
  subtotal_cents int not null,
  discount_cents int not null default 0,
  total_cents int not null,
  deposit_cents int not null,
  notes text,
  cancelled_at timestamptz,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- The database itself refuses double bookings for a provider.
  constraint no_double_booking exclude using gist (
    provider_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('pending_deposit', 'confirmed'))
);
create index on public.appointments (client_id, starts_at);
create index on public.appointments (provider_id, starts_at);

create table public.appointment_items (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  service_id uuid references public.services (id),
  add_on_id uuid references public.add_ons (id),
  name text not null,
  price_cents int not null,
  duration_min int not null,
  check ((service_id is null) <> (add_on_id is null))
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id),
  stripe_payment_intent_id text not null unique,
  stripe_account_id text not null,
  amount_cents int not null,
  status text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.business_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.service_categories enable row level security;
alter table public.specialties enable row level security;
alter table public.providers enable row level security;
alter table public.provider_specialties enable row level security;
alter table public.services enable row level security;
alter table public.provider_services enable row level security;
alter table public.add_ons enable row level security;
alter table public.packages enable row level security;
alter table public.package_services enable row level security;
alter table public.availability_rules enable row level security;
alter table public.time_off enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_items enable row level security;
alter table public.payments enable row level security;

-- Settings and the catalog are public to read, admin to change.
create policy "read settings" on public.business_settings for select using (true);
create policy "admin edits settings" on public.business_settings for update using (public.is_admin());

create policy "read categories" on public.service_categories for select using (true);
create policy "admin manages categories" on public.service_categories for all using (public.is_admin()) with check (public.is_admin());
create policy "read specialties" on public.specialties for select using (true);
create policy "admin manages specialties" on public.specialties for all using (public.is_admin()) with check (public.is_admin());
create policy "read services" on public.services for select using (is_active or public.is_admin());
create policy "admin manages services" on public.services for all using (public.is_admin()) with check (public.is_admin());
create policy "read add-ons" on public.add_ons for select using (is_active or public.is_admin());
create policy "admin manages add-ons" on public.add_ons for all using (public.is_admin()) with check (public.is_admin());
create policy "read packages" on public.packages for select using (is_active or public.is_admin());
create policy "admin manages packages" on public.packages for all using (public.is_admin()) with check (public.is_admin());
create policy "read package services" on public.package_services for select using (true);
create policy "admin manages package services" on public.package_services for all using (public.is_admin()) with check (public.is_admin());

-- Profiles: you see and edit your own. Role cannot be changed by users (see column grants below).
create policy "own profile" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "providers see their clients" on public.profiles for select
  using (exists (select 1 from public.appointments a where a.client_id = profiles.id and a.provider_id = auth.uid()));
create policy "edit own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "admin edits profiles" on public.profiles for update using (public.is_admin());

-- Providers: approved providers are public. A provider edits their own listing.
create policy "read providers" on public.providers for select
  using (is_approved or id = auth.uid() or public.is_admin());
create policy "edit own provider" on public.providers for update using (id = auth.uid()) with check (id = auth.uid());
create policy "admin manages providers" on public.providers for all using (public.is_admin()) with check (public.is_admin());

create policy "read provider specialties" on public.provider_specialties for select using (true);
create policy "provider manages own specialties" on public.provider_specialties for all
  using (provider_id = auth.uid() or public.is_admin()) with check (provider_id = auth.uid() or public.is_admin());

create policy "read provider services" on public.provider_services for select using (true);
create policy "provider manages own services" on public.provider_services for all
  using (provider_id = auth.uid() or public.is_admin()) with check (provider_id = auth.uid() or public.is_admin());

create policy "read availability" on public.availability_rules for select using (true);
create policy "provider manages own availability" on public.availability_rules for all
  using (provider_id = auth.uid() or public.is_admin()) with check (provider_id = auth.uid() or public.is_admin());

-- Time off reasons are private; open slots are computed by get_available_slots instead.
create policy "provider sees own time off" on public.time_off for select using (provider_id = auth.uid() or public.is_admin());
create policy "provider manages own time off" on public.time_off for all
  using (provider_id = auth.uid() or public.is_admin()) with check (provider_id = auth.uid() or public.is_admin());

-- Appointments: visible to the client, the provider and the admin. Written only through functions.
create policy "see own appointments" on public.appointments for select
  using (client_id = auth.uid() or provider_id = auth.uid() or public.is_admin());
create policy "see own appointment items" on public.appointment_items for select
  using (exists (select 1 from public.appointments a where a.id = appointment_id
                 and (a.client_id = auth.uid() or a.provider_id = auth.uid() or public.is_admin())));
create policy "see own payments" on public.payments for select
  using (exists (select 1 from public.appointments a where a.id = appointment_id
                 and (a.client_id = auth.uid() or a.provider_id = auth.uid() or public.is_admin())));

-- Users can't write appointments, items or payments directly; functions and the server do.
revoke insert, update, delete on public.appointments, public.appointment_items, public.payments from anon, authenticated;

-- Protected columns: only the admin or trusted server code may change these.
create function public.is_privileged() returns boolean
language sql stable as $$
  select current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin()
$$;

create function public.guard_profile_update() returns trigger
language plpgsql as $$
begin
  if not public.is_privileged() and (new.role <> old.role or new.id <> old.id) then
    raise exception 'Only an admin can change a role' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_profile_update before update on public.profiles
  for each row execute function public.guard_profile_update();

create function public.guard_provider_update() returns trigger
language plpgsql as $$
begin
  if not public.is_privileged() and (
       new.id <> old.id
    or new.is_approved is distinct from old.is_approved
    or new.suite_label is distinct from old.suite_label
    or new.rating_avg is distinct from old.rating_avg
    or new.rating_count is distinct from old.rating_count
    or new.stripe_account_id is distinct from old.stripe_account_id
    or new.stripe_charges_enabled is distinct from old.stripe_charges_enabled) then
    raise exception 'That provider field is managed by the salon' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_provider_update before update on public.providers
  for each row execute function public.guard_provider_update();
