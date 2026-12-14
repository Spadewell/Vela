// An artist's profile: bio, specialties and their menu.
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, ErrorText, Heading, Loading, Row, Screen, SectionTitle } from '@/components/ui';
import { duration, money, stars } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Provider } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

type Profile = Provider & {
  provider_specialties: { specialties: { name: string } }[];
  provider_services: { price_cents: number; duration_min: number; is_active: boolean; services: { id: string; name: string } }[];
};

export default function ProviderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error } = useQuery(
    async () =>
      unwrap(
        await supabase
          .from('providers')
          .select('*, provider_specialties(specialties(name)), provider_services(price_cents, duration_min, is_active, services(id, name))')
          .eq('id', id)
          .single(),
      ) as Profile,
    [id],
  );

  const menu = data?.provider_services.filter((s) => s.is_active).sort((a, b) => a.price_cents - b.price_cents) ?? [];

  return (
    <Screen>
      <Stack.Screen options={{ title: data?.business_name ?? '' }} />
      {loading && <Loading />}
      <ErrorText>{error}</ErrorText>
      {data && (
        <>
          <Heading sub={[stars(data.rating_avg, data.rating_count), data.suite_label].filter(Boolean).join(' · ')}>
            {data.business_name}
          </Heading>
          {data.bio ? <ThemedText>{data.bio}</ThemedText> : null}
          <Row>
            {data.provider_specialties.map((s) => (
              <Chip key={s.specialties.name} label={s.specialties.name} />
            ))}
          </Row>
          <Button title="Book with this artist" onPress={() => router.push({ pathname: '/book/[providerId]', params: { providerId: id } })} />
          <SectionTitle>Menu</SectionTitle>
          {menu.map((s) => (
            <Card
              key={s.services.id}
              onPress={() => router.push({ pathname: '/book/[providerId]', params: { providerId: id, serviceId: s.services.id } })}>
              <Row style={{ justifyContent: 'space-between' }}>
                <ThemedText type="smallBold">{s.services.name}</ThemedText>
                <ThemedText type="smallBold">{money(s.price_cents)}</ThemedText>
              </Row>
              <ThemedText type="small" themeColor="textSecondary">{duration(s.duration_min)}</ThemedText>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
