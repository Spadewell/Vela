// Artists tab: recommended artists, filtered by specialty.
import { router } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Card, Chip, Empty, ErrorText, Heading, Loading, Row, Screen } from '@/components/ui';
import { money, stars } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { RecommendedProvider } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

type Specialty = { id: string; name: string };

export default function ProvidersScreen() {
  const [specialtyId, setSpecialtyId] = useState<string | null>(null);

  const specialties = useQuery(
    async () => unwrap(await supabase.from('specialties').select('id, name').order('name')) as Specialty[],
    [],
  );
  const providers = useQuery(
    async () =>
      unwrap(await supabase.rpc('recommend_providers', { p_specialty_id: specialtyId, p_limit: 50 })) as RecommendedProvider[],
    [specialtyId],
  );

  return (
    <Screen>
      <Heading sub="Every artist runs their own studio here. Recommended for you first.">Artists</Heading>
      <Row>
        <Chip label="All" selected={!specialtyId} onPress={() => setSpecialtyId(null)} />
        {specialties.data?.map((s) => (
          <Chip key={s.id} label={s.name} selected={specialtyId === s.id} onPress={() => setSpecialtyId(s.id)} />
        ))}
      </Row>
      {providers.loading && <Loading />}
      <ErrorText>{providers.error ?? specialties.error}</ErrorText>
      {providers.data?.map((p) => (
        <Card key={p.provider_id} onPress={() => router.push({ pathname: '/provider/[id]', params: { id: p.provider_id } })}>
          <Row style={{ justifyContent: 'space-between' }}>
            <ThemedText type="smallBold" style={{ fontSize: 17 }}>{p.business_name}</ThemedText>
            <ThemedText type="small">from {money(p.from_price_cents)}</ThemedText>
          </Row>
          <ThemedText type="small" themeColor="textSecondary">
            {stars(p.rating_avg, p.rating_count)}
            {p.booked_before ? ' · You have booked before' : ''}
          </ThemedText>
        </Card>
      ))}
      {providers.data?.length === 0 && <Empty>No artists match that specialty yet.</Empty>}
    </Screen>
  );
}
