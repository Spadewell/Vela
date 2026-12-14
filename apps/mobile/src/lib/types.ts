// Shapes of the rows and function results the app uses.
// Later we can generate these with `supabase gen types typescript`.

export type Role = 'client' | 'provider' | 'admin';

export type Profile = {
  id: string;
  role: Role;
  full_name: string;
  phone: string | null;
  expo_push_token: string | null;
};

export type Category = { id: string; name: string; slug: string; sort_order: number };

export type Service = {
  id: string;
  category_id: string;
  name: string;
  description: string;
  base_price_cents: number;
  base_duration_min: number;
};

export type AddOn = {
  id: string;
  name: string;
  description: string;
  price_cents: number;
  duration_min: number;
  category_id: string | null;
};

export type Package = {
  id: string;
  name: string;
  description: string;
  discount_percent: number;
  package_services: { service_id: string }[];
};

export type Provider = {
  id: string;
  business_name: string;
  bio: string;
  instagram: string | null;
  photo_url: string | null;
  suite_label: string | null;
  timezone: string;
  rating_avg: number;
  rating_count: number;
  is_accepting: boolean;
  stripe_charges_enabled: boolean;
};

export type ProviderService = {
  provider_id: string;
  service_id: string;
  price_cents: number;
  duration_min: number;
  is_active: boolean;
};

export type RecommendedProvider = {
  provider_id: string;
  business_name: string;
  photo_url: string | null;
  rating_avg: number;
  rating_count: number;
  from_price_cents: number;
  booked_before: boolean;
  score: number;
};

export type Quote = {
  items: { kind: 'service' | 'add_on'; id: string; name: string; price_cents: number; duration_min: number }[];
  subtotal_cents: number;
  discount_cents: number;
  package: { id: string; name: string } | null;
  total_cents: number;
  duration_min: number;
  deposit_percent: number;
  deposit_cents: number;
};

export type Slot = { slot_start: string; slot_end: string };

export type Alternative = {
  provider_id: string;
  business_name: string;
  rating_avg: number;
  first_slot: string;
  slots_that_day: number;
};

export type AppointmentStatus =
  | 'pending_deposit' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'expired';

export type Appointment = {
  id: string;
  client_id: string;
  provider_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  total_cents: number;
  deposit_cents: number;
  notes: string | null;
  providers: { business_name: string; timezone: string } | null;
  appointment_items: { name: string }[];
  client?: { full_name: string; phone: string | null } | null; // only loaded on the artist's schedule
};

export type AvailabilityRule = {
  id: string;
  provider_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
};
