-- Vela booking engine: quotes, open slots, recommendations, booking and cancellation.
-- The app calls these with supabase.rpc('function_name', { ...args }).

-- ---------------------------------------------------------------------------
-- Quote: price, duration and deposit for a set of services and add-ons with one provider.
-- Applies the best package discount whose services are all in the selection.
-- ---------------------------------------------------------------------------
create function public.quote_booking(
  p_provider_id uuid,
  p_service_ids uuid[],
  p_add_on_ids uuid[] default '{}'
) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_items jsonb;
  v_subtotal int;
  v_duration int;
  v_service_count int;
  v_best_package record;
  v_discount int := 0;
  v_total int;
  v_deposit_pct int;
begin
  if coalesce(array_length(p_service_ids, 1), 0) = 0 then
    raise exception 'Pick at least one service' using errcode = '22023';
  end if;

  select count(*) into v_service_count
  from provider_services ps join services s on s.id = ps.service_id
  where ps.provider_id = p_provider_id and ps.service_id = any (p_service_ids)
    and ps.is_active and s.is_active;
  if v_service_count <> (select count(distinct x) from unnest(p_service_ids) x) then
    raise exception 'This provider does not offer one of those services' using errcode = '22023';
  end if;

  with lines as (
    select 'service' as kind, s.id, s.name, ps.price_cents, ps.duration_min
    from provider_services ps join services s on s.id = ps.service_id
    where ps.provider_id = p_provider_id and ps.service_id = any (p_service_ids)
    union all
    select 'add_on', a.id, a.name, a.price_cents, a.duration_min
    from add_ons a where a.id = any (p_add_on_ids) and a.is_active
  )
  select coalesce(jsonb_agg(to_jsonb(lines) order by kind desc, name), '[]'::jsonb),
         coalesce(sum(price_cents), 0)::int, coalesce(sum(duration_min), 0)::int
  into v_items, v_subtotal, v_duration
  from lines;

  -- Best package: every service in the package was picked; discount applies to those services.
  select p.id, p.name, (sum(ps.price_cents) * p.discount_percent / 100)::int as discount
  into v_best_package
  from packages p
  join package_services pk on pk.package_id = p.id
  join provider_services ps on ps.service_id = pk.service_id and ps.provider_id = p_provider_id
  where p.is_active
  group by p.id, p.name, p.discount_percent
  having bool_and(pk.service_id = any (p_service_ids))
     and count(*) = (select count(*) from package_services x where x.package_id = p.id)
  order by discount desc
  limit 1;
  if found then v_discount := v_best_package.discount; end if;

  v_total := v_subtotal - v_discount;
  select deposit_percent into v_deposit_pct from business_settings where id = 1;

  return jsonb_build_object(
    'items', v_items,
    'subtotal_cents', v_subtotal,
    'discount_cents', v_discount,
    'package', case when v_discount > 0 then jsonb_build_object('id', v_best_package.id, 'name', v_best_package.name) end,
    'total_cents', v_total,
    'duration_min', v_duration,
    'deposit_percent', v_deposit_pct,
    'deposit_cents', ceil(v_total * v_deposit_pct / 100.0)::int
  );
end $$;

-- ---------------------------------------------------------------------------
-- Upsell: add-ons that fit the picked services, most popular first.
-- ---------------------------------------------------------------------------
create function public.suggest_add_ons(p_service_ids uuid[], p_limit int default 5)
returns setof public.add_ons
language sql stable security definer set search_path = public as $$
  select a.*
  from add_ons a
  left join lateral (
    select count(*) as times_booked from appointment_items ai where ai.add_on_id = a.id
  ) pop on true
  where a.is_active
    and (a.category_id is null
         or a.category_id in (select category_id from services where id = any (p_service_ids)))
  order by pop.times_booked desc, a.price_cents
  limit p_limit
$$;

-- ---------------------------------------------------------------------------
-- Open slots for one provider on one day, for a booking of p_duration_min.
-- Works in the provider's time zone and skips booked time, time off and the past.
-- ---------------------------------------------------------------------------
create function public.get_available_slots(p_provider_id uuid, p_date date, p_duration_min int)
returns table (slot_start timestamptz, slot_end timestamptz)
language sql stable security definer set search_path = public as $$
  with st as (select slot_interval_min, pending_hold_min from business_settings where id = 1),
  prov as (
    select timezone from providers where id = p_provider_id and is_approved and is_accepting
  ),
  windows as (
    select (p_date + r.start_time) at time zone prov.timezone as w_start,
           (p_date + r.end_time) at time zone prov.timezone as w_end
    from availability_rules r cross join prov
    where r.provider_id = p_provider_id and r.weekday = extract(dow from p_date)::int
  ),
  candidates as (
    select gs as s, gs + make_interval(mins => p_duration_min) as e
    from windows w cross join st,
         generate_series(w.w_start, w.w_end - make_interval(mins => p_duration_min),
                         make_interval(mins => st.slot_interval_min)) gs
  )
  select c.s, c.e
  from candidates c cross join st
  where c.s > now()
    and not exists (
      select 1 from appointments a
      where a.provider_id = p_provider_id
        and tstzrange(a.starts_at, a.ends_at) && tstzrange(c.s, c.e)
        and (a.status = 'confirmed'
             or (a.status = 'pending_deposit' and a.created_at > now() - make_interval(mins => st.pending_hold_min))))
    and not exists (
      select 1 from time_off t
      where t.provider_id = p_provider_id and tstzrange(t.starts_at, t.ends_at) && tstzrange(c.s, c.e))
  order by c.s
$$;

-- ---------------------------------------------------------------------------
-- Recommendations (rule-based for now).
-- Score = rating weighted by number of reviews + a bump for providers the client has booked before.
-- ---------------------------------------------------------------------------
create function public.recommend_providers(
  p_category_id uuid default null,
  p_specialty_id uuid default null,
  p_limit int default 10
) returns table (
  provider_id uuid, business_name text, photo_url text, rating_avg numeric, rating_count int,
  from_price_cents int, booked_before boolean, score numeric
)
language sql stable security definer set search_path = public as $$
  select p.id, p.business_name, p.photo_url, p.rating_avg, p.rating_count,
         min(ps.price_cents)::int,
         bool_or(prev.id is not null),
         round((p.rating_avg * p.rating_count + 4.0 * 5) / (p.rating_count + 5)   -- pull small samples toward 4 stars
               + case when bool_or(prev.id is not null) then 1 else 0 end, 3)
  from providers p
  join provider_services ps on ps.provider_id = p.id and ps.is_active
  join services s on s.id = ps.service_id and s.is_active
  left join appointments prev on prev.provider_id = p.id and prev.client_id = auth.uid()
                              and prev.status = 'completed'
  where p.is_approved and p.is_accepting
    and (p_category_id is null or s.category_id = p_category_id)
    and (p_specialty_id is null or exists (
          select 1 from provider_specialties x where x.provider_id = p.id and x.specialty_id = p_specialty_id))
  group by p.id
  order by 8 desc, p.business_name
  limit p_limit
$$;

-- ---------------------------------------------------------------------------
-- Alternatives: other providers who offer all the picked services and have an opening that day.
-- ---------------------------------------------------------------------------
create function public.suggest_alternative_providers(
  p_service_ids uuid[],
  p_date date,
  p_exclude_provider_id uuid default null,
  p_limit int default 5
) returns table (provider_id uuid, business_name text, rating_avg numeric, first_slot timestamptz, slots_that_day int)
language sql stable security definer set search_path = public as $$
  with capable as (
    select ps.provider_id, sum(ps.duration_min)::int as duration_min
    from provider_services ps
    where ps.service_id = any (p_service_ids) and ps.is_active
      and ps.provider_id is distinct from p_exclude_provider_id
    group by ps.provider_id
    having count(*) = (select count(distinct x) from unnest(p_service_ids) x)
  )
  select p.id, p.business_name, p.rating_avg, min(sl.slot_start), count(sl.slot_start)::int
  from capable c
  join providers p on p.id = c.provider_id and p.is_approved and p.is_accepting
  cross join lateral public.get_available_slots(c.provider_id, p_date, c.duration_min) sl
  group by p.id
  order by min(sl.slot_start), p.rating_avg desc
  limit p_limit
$$;

-- ---------------------------------------------------------------------------
-- Book: re-quotes on the server (never trusts client prices), holds the slot as pending_deposit.
-- The appointment becomes confirmed when the Stripe webhook sees the deposit paid.
-- ---------------------------------------------------------------------------
create function public.create_appointment(
  p_provider_id uuid,
  p_starts_at timestamptz,
  p_service_ids uuid[],
  p_add_on_ids uuid[] default '{}',
  p_notes text default null
) returns public.appointments
language plpgsql security definer set search_path = public as $$
declare
  v_quote jsonb;
  v_appt appointments;
  v_hold int;
begin
  if auth.uid() is null then
    raise exception 'Sign in to book' using errcode = '42501';
  end if;

  v_quote := quote_booking(p_provider_id, p_service_ids, p_add_on_ids);

  if not exists (
    select 1 from get_available_slots(p_provider_id, (p_starts_at at time zone
             (select timezone from providers where id = p_provider_id))::date,
           (v_quote ->> 'duration_min')::int) s
    where s.slot_start = p_starts_at
  ) then
    raise exception 'That time is no longer available' using errcode = 'P0001';
  end if;

  -- Release unpaid holds that timed out, so they don't block this booking.
  select pending_hold_min into v_hold from business_settings where id = 1;
  update appointments set status = 'expired'
  where provider_id = p_provider_id and status = 'pending_deposit'
    and created_at <= now() - make_interval(mins => v_hold);

  insert into appointments (client_id, provider_id, starts_at, ends_at, status,
                            subtotal_cents, discount_cents, total_cents, deposit_cents, notes)
  values (auth.uid(), p_provider_id, p_starts_at,
          p_starts_at + make_interval(mins => (v_quote ->> 'duration_min')::int),
          case when (v_quote ->> 'deposit_cents')::int = 0 then 'confirmed' else 'pending_deposit' end::appointment_status,
          (v_quote ->> 'subtotal_cents')::int, (v_quote ->> 'discount_cents')::int,
          (v_quote ->> 'total_cents')::int, (v_quote ->> 'deposit_cents')::int, p_notes)
  returning * into v_appt;

  insert into appointment_items (appointment_id, service_id, add_on_id, name, price_cents, duration_min)
  select v_appt.id,
         case when i ->> 'kind' = 'service' then (i ->> 'id')::uuid end,
         case when i ->> 'kind' = 'add_on' then (i ->> 'id')::uuid end,
         i ->> 'name', (i ->> 'price_cents')::int, (i ->> 'duration_min')::int
  from jsonb_array_elements(v_quote -> 'items') i;

  return v_appt;
exception
  when exclusion_violation then
    raise exception 'That time was just taken' using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------------
-- Cancel: client or provider. Deposit refunds are handled by the server (sprint 2 policy).
-- ---------------------------------------------------------------------------
create function public.cancel_appointment(p_appointment_id uuid)
returns public.appointments
language plpgsql security definer set search_path = public as $$
declare
  v_appt appointments;
begin
  update appointments set status = 'cancelled', cancelled_at = now()
  where id = p_appointment_id
    and status in ('pending_deposit', 'confirmed')
    and (client_id = auth.uid() or provider_id = auth.uid() or is_admin())
  returning * into v_appt;
  if not found then
    raise exception 'Appointment not found or already closed' using errcode = 'P0002';
  end if;
  return v_appt;
end $$;

-- Internal helpers stay off the public API; booking needs a signed-in user.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.create_appointment(uuid, timestamptz, uuid[], uuid[], text) from public, anon;
revoke execute on function public.cancel_appointment(uuid) from public, anon;
grant execute on function public.create_appointment(uuid, timestamptz, uuid[], uuid[], text) to authenticated;
grant execute on function public.cancel_appointment(uuid) to authenticated;
