-- Exercises the booking engine as real users would, through RLS. Run with supabase/tests/run_local.sh.
\set ON_ERROR_STOP on
insert into auth.users (id, email, raw_user_meta_data) values
  ('70000000-0000-0000-0000-000000000001', 'client@example.com', '{"full_name":"Test Client"}'),
  ('70000000-0000-0000-0000-000000000002', 'newpro@example.com', '{"role":"provider","full_name":"New Pro"}');

-- Next Tuesday, in the salon's time zone.
select (current_date + (7 - ((extract(dow from current_date)::int + 5) % 7)))::date as tue \gset
select :'tue'::date as tuesday, extract(dow from :'tue'::date) as dow;

begin;
set local role authenticated;
set local request.jwt.claim.sub = '70000000-0000-0000-0000-000000000001';

\echo '--- client sees 3 approved providers, not the unapproved new one'
select count(*) = 3 as ok from providers;

\echo '--- quote: Ava, gel manicure + spa pedicure (package) + chrome'
select quote_booking('60000000-0000-0000-0000-000000000001',
  array['30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000008']::uuid[],
  array['40000000-0000-0000-0000-000000000002']::uuid[]) as q \gset
select :'q'::jsonb ->> 'subtotal_cents' as subtotal, :'q'::jsonb ->> 'discount_cents' as discount,
       :'q'::jsonb ->> 'total_cents' as total, :'q'::jsonb ->> 'deposit_cents' as deposit,
       :'q'::jsonb ->> 'duration_min' as minutes, :'q'::jsonb -> 'package' ->> 'name' as package;

\echo '--- add-on suggestions for a gel manicure'
select name from suggest_add_ons(array['30000000-0000-0000-0000-000000000002']::uuid[]);

\echo '--- recommendations for manicures'
select business_name, score from recommend_providers('10000000-0000-0000-0000-000000000001');

\echo '--- first 3 slots for a 115 minute booking with Ava on Tuesday'
select slot_start at time zone 'America/New_York' from get_available_slots('60000000-0000-0000-0000-000000000001', :'tue', 115) limit 3;

\echo '--- book 9:00'
select id as appt_id, status, total_cents, deposit_cents from create_appointment(
  '60000000-0000-0000-0000-000000000001', (:'tue'::date + time '09:00') at time zone 'America/New_York',
  array['30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000008']::uuid[],
  array['40000000-0000-0000-0000-000000000002']::uuid[]) \gset
select :'appt_id' is not null as booked;
select count(*) as items from appointment_items where appointment_id = :'appt_id';

\echo '--- 9:00 and 10:00 are gone, first slot is now 11:00 (09:00 + 115 min = 10:55, rounded to 15)'
select min(slot_start) at time zone 'America/New_York' as first_slot from get_available_slots('60000000-0000-0000-0000-000000000001', :'tue', 45);

\echo '--- double booking is refused'
savepoint s1;
\set ON_ERROR_STOP off
select create_appointment('60000000-0000-0000-0000-000000000001', (:'tue'::date + time '09:30') at time zone 'America/New_York',
  array['30000000-0000-0000-0000-000000000002']::uuid[]);
\set ON_ERROR_STOP on
rollback to savepoint s1;

\echo '--- alternatives for a gel manicure on Tuesday, excluding Ava'
select business_name, first_slot at time zone 'America/New_York' as first_slot, slots_that_day from suggest_alternative_providers(array['30000000-0000-0000-0000-000000000002']::uuid[], :'tue', '60000000-0000-0000-0000-000000000001');

\echo '--- client cannot write appointments directly or change their role'
savepoint s2;
\set ON_ERROR_STOP off
update appointments set status = 'confirmed' where id = :'appt_id';
rollback to savepoint s2;
update profiles set role = 'admin' where id = auth.uid();
\set ON_ERROR_STOP on
rollback to savepoint s2;

\echo '--- cancel frees the slot'
select status from cancel_appointment(:'appt_id');
select min(slot_start) at time zone 'America/New_York' as first_slot from get_available_slots('60000000-0000-0000-0000-000000000001', :'tue', 45);
commit;

begin;
set local role authenticated;
set local request.jwt.claim.sub = '70000000-0000-0000-0000-000000000002';
\echo '--- new provider cannot approve themselves'
\set ON_ERROR_STOP off
update providers set is_approved = true where id = auth.uid();
\set ON_ERROR_STOP on
rollback;

begin;
set local role anon;
\echo '--- signed-out visitors can browse the catalog but not book'
select count(*) as services from services;
\set ON_ERROR_STOP off
select create_appointment('60000000-0000-0000-0000-000000000001', now() + interval '2 days', array['30000000-0000-0000-0000-000000000002']::uuid[]);
\set ON_ERROR_STOP on
rollback;

\echo '--- an artist sees names of clients who booked them (Ava too, from the earlier cancelled booking)'
begin;
set local role authenticated;
set local request.jwt.claim.sub = '70000000-0000-0000-0000-000000000001';
select id as appt2 from create_appointment('60000000-0000-0000-0000-000000000003',
  (:'tue'::date + time '13:00') at time zone 'America/New_York', array['30000000-0000-0000-0000-000000000007']::uuid[]) \gset
set local request.jwt.claim.sub = '60000000-0000-0000-0000-000000000003';
select full_name as mia_sees from profiles where id = '70000000-0000-0000-0000-000000000001';
set local request.jwt.claim.sub = '60000000-0000-0000-0000-000000000001';
select count(*) as ava_sees_clients from profiles where id = '70000000-0000-0000-0000-000000000001';
rollback;
