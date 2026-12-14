-- Demo data for local development and client demos. Prices and providers are placeholders,
-- not the salon's real menu. Supabase runs this file on `supabase db reset`.

insert into public.service_categories (id, name, slug, sort_order) values
  ('10000000-0000-0000-0000-000000000001', 'Manicures', 'manicures', 1),
  ('10000000-0000-0000-0000-000000000002', 'Extensions', 'extensions', 2),
  ('10000000-0000-0000-0000-000000000003', 'Pedicures', 'pedicures', 3);

insert into public.specialties (id, name, slug, category_id) values
  ('20000000-0000-0000-0000-000000000001', 'Gel and structured manicures', 'gel', '10000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000002', 'Acrylic and Gel-X', 'extensions', '10000000-0000-0000-0000-000000000002'),
  ('20000000-0000-0000-0000-000000000003', 'Hand-painted nail art', 'nail-art', null),
  ('20000000-0000-0000-0000-000000000004', 'Spa pedicures', 'spa-pedicures', '10000000-0000-0000-0000-000000000003');

insert into public.services (id, category_id, name, description, base_price_cents, base_duration_min) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Classic manicure', 'Shape, cuticle care and regular polish.', 3500, 30),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Gel manicure', 'Long-wear gel polish with cuticle care.', 5000, 45),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'Structured gel manicure', 'Builder gel overlay for strength on natural nails.', 6500, 60),
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', 'Acrylic full set', 'Full set of acrylic extensions.', 7500, 90),
  ('30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000002', 'Acrylic fill', 'Fill for an existing acrylic set.', 5500, 60),
  ('30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000002', 'Gel-X extensions', 'Soft gel full-cover extensions.', 8500, 90),
  ('30000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000003', 'Classic pedicure', 'Soak, shape, cuticle care and polish.', 4500, 45),
  ('30000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000003', 'Spa pedicure', 'Classic pedicure plus scrub, mask and massage.', 6500, 60),
  ('30000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000003', 'Gel pedicure', 'Pedicure finished with gel polish.', 6000, 60);

insert into public.add_ons (id, name, description, price_cents, duration_min, category_id) values
  ('40000000-0000-0000-0000-000000000001', 'French tip', 'Classic or colored tips.', 1000, 10, null),
  ('40000000-0000-0000-0000-000000000002', 'Chrome finish', 'Mirror chrome powder.', 1500, 10, null),
  ('40000000-0000-0000-0000-000000000003', 'Hand-painted art (2 nails)', 'Custom design on two accent nails.', 2500, 30, null),
  ('40000000-0000-0000-0000-000000000004', 'Gel removal', 'Safe soak-off of existing gel.', 1500, 15, '10000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-000000000005', 'Extra length', 'For extensions past medium length.', 1000, 10, '10000000-0000-0000-0000-000000000002'),
  ('40000000-0000-0000-0000-000000000006', 'Paraffin treatment', 'Warm paraffin wax for softer skin.', 1500, 15, '10000000-0000-0000-0000-000000000003');

insert into public.packages (id, name, description, discount_percent) values
  ('50000000-0000-0000-0000-000000000001', 'Signature mani-pedi', 'Gel manicure and spa pedicure together.', 10),
  ('50000000-0000-0000-0000-000000000002', 'Full glam', 'Gel-X extensions and a gel pedicure.', 10);
insert into public.package_services (package_id, service_id) values
  ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002'),
  ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000008'),
  ('50000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000006'),
  ('50000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000009');

-- Demo providers. The sign-up trigger creates their profile and provider rows.
insert into auth.users (id, email, raw_user_meta_data) values
  ('60000000-0000-0000-0000-000000000001', 'ava.demo@example.com', '{"role":"provider","full_name":"Ava Monroe"}'),
  ('60000000-0000-0000-0000-000000000002', 'jade.demo@example.com', '{"role":"provider","full_name":"Jade Carter"}'),
  ('60000000-0000-0000-0000-000000000003', 'mia.demo@example.com', '{"role":"provider","full_name":"Mia Brooks"}');

update public.providers set is_approved = true, suite_label = s.suite, bio = s.bio, business_name = s.biz,
  rating_avg = s.avg, rating_count = s.cnt
from (values
  ('60000000-0000-0000-0000-000000000001'::uuid, 'Suite 1', 'Nails by Ava', 'Structured gel and soft, everyday nail art.', 4.90, 42),
  ('60000000-0000-0000-0000-000000000002'::uuid, 'Suite 2', 'Jade Nail Studio', 'Sculpted acrylics and Gel-X with bold art.', 4.70, 18),
  ('60000000-0000-0000-0000-000000000003'::uuid, 'Suite 3', 'Mia''s Spa Bar', 'Relaxing spa pedicures and clean manicures.', 4.80, 7)
) as s(id, suite, biz, bio, avg, cnt)
where providers.id = s.id;

insert into public.provider_specialties (provider_id, specialty_id) values
  ('60000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001'),
  ('60000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003'),
  ('60000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002'),
  ('60000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003'),
  ('60000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004'),
  ('60000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001');

-- Each provider offers a subset of the menu at their own price.
insert into public.provider_services (provider_id, service_id, price_cents, duration_min) values
  ('60000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 4000, 30),
  ('60000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 5500, 45),
  ('60000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 7000, 60),
  ('60000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000008', 7000, 60),
  ('60000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 5000, 45),
  ('60000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000004', 8000, 90),
  ('60000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000005', 6000, 60),
  ('60000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000006', 9000, 90),
  ('60000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000009', 6000, 60),
  ('60000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 3500, 30),
  ('60000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002', 5000, 45),
  ('60000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000007', 4500, 45),
  ('60000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000008', 6500, 60),
  ('60000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000009', 6000, 60);

-- Hours: everyone works Tuesday to Saturday; Ava also does Sunday afternoons.
insert into public.availability_rules (provider_id, weekday, start_time, end_time)
select p.id, d.weekday, d.start_time, d.end_time
from (values
  ('60000000-0000-0000-0000-000000000001'::uuid), ('60000000-0000-0000-0000-000000000002'::uuid),
  ('60000000-0000-0000-0000-000000000003'::uuid)) as p(id)
cross join (values (2, '09:00'::time, '17:00'::time), (3, '09:00', '17:00'), (4, '11:00', '19:00'),
                   (5, '11:00', '19:00'), (6, '09:00', '15:00')) as d(weekday, start_time, end_time);
insert into public.availability_rules (provider_id, weekday, start_time, end_time) values
  ('60000000-0000-0000-0000-000000000001', 0, '12:00', '17:00');
