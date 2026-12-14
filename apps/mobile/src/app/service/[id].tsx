// One service: what it is, and every artist who offers it with their own price and time.
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Card, ErrorText, Heading, Loading, Row, Screen, SectionTitle } from '@/components/ui';
import { duration, money, stars } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Provider, ProviderService, Service } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

type Offer = ProviderService & { providers: Pick<Provider, 'id' | 'business_name' | 'rating_avg' | 'rating_count' | 'suite_label'> };

export default function ServiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data, loading, error } = useQuery(async () => {
    const [service, offers] = await Promise.all([
      supabase.from('services').select('*').eq('id', id).single(),
      supabase
        .from('provider_services')
        .select('*, providers!inner(id, business_name, rating_avg, rating_count, suite_label, is_approved, is_accepting)')
        .eq('service_id', id)
        .eq('is_active', true)
        .eq('providers.is_approved', true)
        .eq('providers.is_accepting', true)
        .order('price_cents'),
    ]);
    return { service: unwrap(service) as Service, offers: unwrap(offers) as Offer[] };
  }, [id]);

  return (
    <Screen>
      <Stack.Screen options={{ title: data?.service.name ?? '' }} />
      {loading && <Loading />}
      <ErrorText>{error}</ErrorText>
      {data && (
        <>
          <Heading sub={data.service.description}>{data.service.name}</Heading>
          <SectionTitle>Choose your artist</SectionTitle>
          {data.offers.map((o) => (
            <Card
              key={o.provider_id}
              onPress={() =>
                router.push({ pathname: '/book/[providerId]', params: { providerId: o.provider_id, serviceId: id } })
              }>
              <Row style={{ justifyContent: 'space-between' }}>
                <ThemedText type="smallBold" style={{ fontSize: 17 }}>{o.providers.business_name}</ThemedText>
                <ThemedText type="smallBold">{money(o.price_cents)}</ThemedText>
              </Row>
              <ThemedText type="small" themeColor="textSecondary">
                {stars(o.providers.rating_avg, o.providers.rating_count)} · {duration(o.duration_min)}
                {o.providers.suite_label ? ` · ${o.providers.suite_label}` : ''}
              </ThemedText>
            </Card>
          ))}
          {data.offers.length === 0 && (
            <ThemedText themeColor="textSecondary">No artist is offering this right now.</ThemedText>
          )}
        </>
      )}
    </Screen>
  );
}
