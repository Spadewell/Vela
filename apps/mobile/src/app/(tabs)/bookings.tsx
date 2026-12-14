// Bookings tab. Clients see their appointments; artists see their schedule.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, Empty, ErrorText, Heading, Loading, Row, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { dateLabel, money, statusLabel, time } from '@/lib/format';
import { payDeposit } from '@/lib/payments';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Appointment } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

export default function BookingsScreen() {
  const { session, profile } = useAuth();
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming');
  const isProvider = profile?.role === 'provider';

  const appts = useQuery(async () => {
    if (!session) return [] as Appointment[];
    const now = new Date().toISOString();
    let q = supabase
      .from('appointments')
      .select('*, providers(business_name, timezone), appointment_items(name), client:profiles!appointments_client_id_fkey(full_name, phone)')
      .eq(isProvider ? 'provider_id' : 'client_id', session.user.id);
    q = view === 'upcoming'
      ? q.gte('ends_at', now).in('status', ['pending_deposit', 'confirmed']).order('starts_at')
      : q.or(`ends_at.lt.${now},status.in.(cancelled,completed,no_show,expired)`).order('starts_at', { ascending: false }).limit(50);
    return unwrap(await q) as Appointment[];
  }, [session?.user.id, isProvider, view]);

  // Refresh whenever the tab comes back into view (for example, right after booking).
  const { reload } = appts;
  useFocusEffect(useCallback(() => reload(), [reload]));

  async function cancel(a: Appointment) {
    Alert.alert('Cancel this appointment?', 'Deposit refunds follow the salon policy.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel appointment',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.rpc('cancel_appointment', { p_appointment_id: a.id });
          if (error) Alert.alert('Could not cancel', errorMessage(error));
          appts.reload();
        },
      },
    ]);
  }

  async function pay(a: Appointment) {
    try {
      const result = await payDeposit(a.id);
      if (result === 'paid') Alert.alert('Thank you', 'Deposit received.');
      appts.reload();
    } catch (e) {
      Alert.alert('Payment problem', errorMessage(e));
    }
  }

  if (!session) {
    return (
      <Screen>
        <Heading>Bookings</Heading>
        <Empty>Sign in to see your appointments.</Empty>
        <Button title="Sign in" onPress={() => router.push('/sign-in')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Heading>{isProvider ? 'My schedule' : 'My bookings'}</Heading>
      <Row>
        <Chip label="Upcoming" selected={view === 'upcoming'} onPress={() => setView('upcoming')} />
        <Chip label="Past" selected={view === 'past'} onPress={() => setView('past')} />
      </Row>
      {appts.loading && <Loading />}
      <ErrorText>{appts.error}</ErrorText>
      {appts.data?.map((a) => {
        const tz = a.providers?.timezone;
        return (
          <Card key={a.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <ThemedText type="smallBold">{dateLabel(a.starts_at, tz)} · {time(a.starts_at, tz)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">{statusLabel(a.status)}</ThemedText>
            </Row>
            <ThemedText>{isProvider ? `${a.client?.full_name || 'Client'}${a.client?.phone ? ` · ${a.client.phone}` : ''}` : a.providers?.business_name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{a.appointment_items.map((i) => i.name).join(', ')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Total {money(a.total_cents)} · deposit {money(a.deposit_cents)}
            </ThemedText>
            {a.notes ? <ThemedText type="small">“{a.notes}”</ThemedText> : null}
            {view === 'upcoming' && (
              <Row style={{ marginTop: 8 }}>
                {!isProvider && a.status === 'pending_deposit' && <Button title="Pay deposit" onPress={() => pay(a)} />}
                <Button title="Cancel" variant="danger" onPress={() => cancel(a)} />
              </Row>
            )}
          </Card>
        );
      })}
      {appts.data?.length === 0 && <Empty>Nothing here yet.</Empty>}
    </Screen>
  );
}
