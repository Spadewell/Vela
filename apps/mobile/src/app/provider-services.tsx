// Artists choose which services from the salon menu they offer, at their own price and time.
import { useState } from 'react';
import { Alert, Switch } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, ErrorText, Field, Loading, Row, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { errorMessage, supabase } from '@/lib/supabase';
import type { ProviderService, Service } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

type Draft = { offered: boolean; price: string; minutes: string };

export default function ProviderServicesScreen() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [edits, setEdits] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState(false);

  const data = useQuery(async () => {
    const [services, mine] = await Promise.all([
      supabase.from('services').select('*').order('category_id').order('base_price_cents'),
      supabase.from('provider_services').select('*').eq('provider_id', userId),
    ]);
    return { services: unwrap(services) as Service[], mine: unwrap(mine) as ProviderService[] };
  }, [userId]);

  // What's saved, with any unsaved edits on top.
  const drafts: Record<string, Draft> = {};
  for (const s of data.data?.services ?? []) {
    const m = data.data?.mine.find((x) => x.service_id === s.id);
    drafts[s.id] = edits[s.id] ?? {
      offered: !!m?.is_active,
      price: String((m?.price_cents ?? s.base_price_cents) / 100),
      minutes: String(m?.duration_min ?? s.base_duration_min),
    };
  }
  const update = (id: string, patch: Partial<Draft>) => setEdits({ ...edits, [id]: { ...drafts[id], ...patch } });

  async function save() {
    const rows = Object.entries(drafts).map(([service_id, d]) => ({
      provider_id: userId,
      service_id,
      price_cents: Math.round(Number(d.price) * 100),
      duration_min: Math.round(Number(d.minutes)),
      is_active: d.offered,
    }));
    if (rows.some((r) => r.is_active && (!(r.price_cents >= 0) || !(r.duration_min > 0)))) {
      Alert.alert('Check your entries', 'Each offered service needs a price and a length in minutes.');
      return;
    }
    setSaving(true);
    try {
      // Services you stop offering are kept but switched off, so past bookings still make sense.
      unwrap(await supabase.from('provider_services').upsert(rows.filter((r) => r.is_active || data.data?.mine.some((m) => m.service_id === r.service_id))));
      Alert.alert('Saved', 'Your menu is updated.');
      setEdits({});
      data.reload();
    } catch (e) {
      Alert.alert('Could not save', errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (data.loading && !data.data) return <Loading />;

  return (
    <Screen>
      <ErrorText>{data.error}</ErrorText>
      {data.data?.services.map((s) => {
        const d = drafts[s.id];
        if (!d) return null;
        return (
          <Card key={s.id} selected={d.offered}>
            <Row style={{ justifyContent: 'space-between' }}>
              <ThemedText type="smallBold">{s.name}</ThemedText>
              <Switch value={d.offered} onValueChange={(offered) => update(s.id, { offered })} />
            </Row>
            <ThemedText type="small" themeColor="textSecondary">Salon guide price {money(s.base_price_cents)}</ThemedText>
            {d.offered && (
              <Row>
                <Field label="Your price ($)" value={d.price} onChangeText={(price) => update(s.id, { price })} keyboardType="decimal-pad" style={{ width: 120 }} />
                <Field label="Minutes" value={d.minutes} onChangeText={(minutes) => update(s.id, { minutes })} keyboardType="number-pad" style={{ width: 100 }} />
              </Row>
            )}
          </Card>
        );
      })}
      <Button title="Save my services" onPress={save} loading={saving} />
    </Screen>
  );
}
