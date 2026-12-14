// Services tab: the salon's menu by category, plus packages that save money.
import { router } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Card, Chip, ErrorText, Heading, Loading, Row, Screen, SectionTitle } from '@/components/ui';
import { duration, money } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Category, Package, Service } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

export default function ServicesScreen() {
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const { data, loading, error } = useQuery(async () => {
    const [categories, services, packages] = await Promise.all([
      supabase.from('service_categories').select('*').order('sort_order'),
      supabase.from('services').select('*').order('base_price_cents'),
      supabase.from('packages').select('*, package_services(service_id)'),
    ]);
    return {
      categories: unwrap(categories) as Category[],
      services: unwrap(services) as Service[],
      packages: unwrap(packages) as Package[],
    };
  }, []);

  const services = (data?.services ?? []).filter((s) => !categoryId || s.category_id === categoryId);
  const serviceName = (id: string) => data?.services.find((s) => s.id === id)?.name ?? '';

  return (
    <Screen>
      <Heading sub="Pick a service, then choose your artist.">Services</Heading>
      {loading && <Loading />}
      <ErrorText>{error}</ErrorText>

      {data && (
        <>
          <Row>
            <Chip label="All" selected={!categoryId} onPress={() => setCategoryId(null)} />
            {data.categories.map((c) => (
              <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
            ))}
          </Row>

          {services.map((s) => (
            <Card key={s.id} onPress={() => router.push({ pathname: '/service/[id]', params: { id: s.id } })}>
              <Row style={{ justifyContent: 'space-between' }}>
                <ThemedText type="smallBold" style={{ fontSize: 17 }}>{s.name}</ThemedText>
                <ThemedText type="smallBold">from {money(s.base_price_cents)}</ThemedText>
              </Row>
              <ThemedText type="small" themeColor="textSecondary">{s.description}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">About {duration(s.base_duration_min)}</ThemedText>
            </Card>
          ))}

          {data.packages.length > 0 && <SectionTitle>Packages</SectionTitle>}
          {data.packages.map((p) => (
            <Card key={p.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <ThemedText type="smallBold" style={{ fontSize: 17 }}>{p.name}</ThemedText>
                <ThemedText type="smallBold">Save {p.discount_percent}%</ThemedText>
              </Row>
              <ThemedText type="small" themeColor="textSecondary">
                {p.package_services.map((x) => serviceName(x.service_id)).join(' + ')}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Book these together with one artist and the discount applies automatically.
              </ThemedText>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
