// Artists set their weekly hours. One time range per day keeps it simple for now.
import { useState } from 'react';
import { Alert, Switch } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, ErrorText, Field, Loading, Row, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { WEEKDAYS } from '@/lib/format';
import { errorMessage, supabase } from '@/lib/supabase';
import type { AvailabilityRule } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

type Day = { open: boolean; start: string; end: string };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function ProviderHoursScreen() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [edits, setEdits] = useState<Day[] | null>(null);
  const [saving, setSaving] = useState(false);

  const rules = useQuery(
    async () => unwrap(await supabase.from('availability_rules').select('*').eq('provider_id', userId)) as AvailabilityRule[],
    [userId],
  );

  // What's saved, with any unsaved edits on top.
  const saved: Day[] = WEEKDAYS.map((_, i) => {
    const r = rules.data?.find((x) => x.weekday === i);
    return r ? { open: true, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5) } : { open: false, start: '09:00', end: '17:00' };
  });
  const days = edits ?? saved;
  const update = (i: number, patch: Partial<Day>) => setEdits(days.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  async function save() {
    const bad = days.find((d) => d.open && (!TIME.test(d.start) || !TIME.test(d.end) || d.end <= d.start));
    if (bad) {
      Alert.alert('Check your times', 'Use 24-hour times like 09:00 and 17:30, with the end after the start.');
      return;
    }
    setSaving(true);
    try {
      // Replace the whole week: delete old rules, insert the new ones.
      unwrap(await supabase.from('availability_rules').delete().eq('provider_id', userId));
      const rows = days
        .map((d, weekday) => ({ provider_id: userId, weekday, start_time: d.start, end_time: d.end, open: d.open }))
        .filter((r) => r.open)
        .map(({ open: _open, ...r }) => r);
      if (rows.length) unwrap(await supabase.from('availability_rules').insert(rows));
      Alert.alert('Saved', 'Clients can now book in these hours.');
      setEdits(null);
      rules.reload();
    } catch (e) {
      Alert.alert('Could not save', errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (rules.loading && !rules.data) return <Loading />;

  return (
    <Screen>
      <ErrorText>{rules.error}</ErrorText>
      {days.map((d, i) => (
        <Card key={WEEKDAYS[i]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <ThemedText type="smallBold">{WEEKDAYS[i]}</ThemedText>
            <Switch value={d.open} onValueChange={(open) => update(i, { open })} />
          </Row>
          {d.open && (
            <Row>
              <Field label="From" value={d.start} onChangeText={(start) => update(i, { start })} style={{ width: 110 }} />
              <Field label="To" value={d.end} onChangeText={(end) => update(i, { end })} style={{ width: 110 }} />
            </Row>
          )}
        </Card>
      ))}
      <Button title="Save hours" onPress={save} loading={saving} />
    </Screen>
  );
}
