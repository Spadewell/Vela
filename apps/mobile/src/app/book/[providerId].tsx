// Booking flow with one artist: pick services and add-ons, see the live quote,
// pick a day and time, then hold the slot and pay the deposit.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, Empty, ErrorText, Field, Loading, Row, Screen, SectionTitle } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { dayChip, duration, isoDate, money, time } from '@/lib/format';
import { payDeposit } from '@/lib/payments';
import { errorMessage, supabase } from '@/lib/supabase';
import type { AddOn, Alternative, Appointment, Provider, Quote, Slot } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

type Offer = { service_id: string; price_cents: number; duration_min: number; services: { name: string } };
const DAYS_AHEAD = 21;

export default function BookScreen() {
  const params = useLocalSearchParams<{ providerId: string; serviceId?: string; serviceIds?: string }>();
  const providerId = params.providerId;
  const { session } = useAuth();

  const initial = (params.serviceIds ?? params.serviceId ?? '').split(',').filter(Boolean);
  const [serviceIds, setServiceIds] = useState<string[]>(initial);
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [day, setDay] = useState(isoDate(0));
  const [picked, setPicked] = useState<{ slot: Slot; key: string } | null>(null);
  const [notes, setNotes] = useState('');
  const [booking, setBooking] = useState(false);

  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => isoDate(i)), []);

  const provider = useQuery(async () => {
    const result = await supabase
      .from('providers')
      .select('id, business_name, timezone, provider_services(service_id, price_cents, duration_min, is_active, services(name))')
      .eq('id', providerId)
      .eq('provider_services.is_active', true)
      .single();
    return unwrap(result) as unknown as Pick<Provider, 'id' | 'business_name' | 'timezone'> & { provider_services: Offer[] };
  }, [providerId]);
  const tz = provider.data?.timezone;

  // Live quote: re-priced on the server every time the selection changes.
  const quote = useQuery(async () => {
    if (!serviceIds.length) return null;
    return unwrap(
      await supabase.rpc('quote_booking', { p_provider_id: providerId, p_service_ids: serviceIds, p_add_on_ids: addOnIds }),
    ) as Quote;
  }, [providerId, serviceIds.join(), addOnIds.join()]);

  const addOns = useQuery(async () => {
    if (!serviceIds.length) return [] as AddOn[];
    return unwrap(await supabase.rpc('suggest_add_ons', { p_service_ids: serviceIds })) as AddOn[];
  }, [serviceIds.join()]);

  const minutes = quote.data?.duration_min ?? 0;
  const slots = useQuery(async () => {
    if (!minutes) return [] as Slot[];
    return unwrap(
      await supabase.rpc('get_available_slots', { p_provider_id: providerId, p_date: day, p_duration_min: minutes }),
    ) as Slot[];
  }, [providerId, day, minutes]);

  const noSlots = !!minutes && !slots.loading && slots.data?.length === 0;
  const alternatives = useQuery(async () => {
    if (!noSlots) return [] as Alternative[];
    return unwrap(
      await supabase.rpc('suggest_alternative_providers', {
        p_service_ids: serviceIds,
        p_date: day,
        p_exclude_provider_id: providerId,
      }),
    ) as Alternative[];
  }, [noSlots, day, serviceIds.join(), providerId]);

  // A picked time only counts for the day and length it was picked for.
  const slotKey = `${day}|${minutes}`;
  const slot = picked?.key === slotKey ? picked.slot : null;
  const setSlot = (s: Slot) => setPicked({ slot: s, key: slotKey });

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  async function confirm() {
    if (!session) {
      router.push('/sign-in');
      return;
    }
    if (!slot) return;
    setBooking(true);
    try {
      const appt = unwrap(
        await supabase.rpc('create_appointment', {
          p_provider_id: providerId,
          p_starts_at: slot.slot_start,
          p_service_ids: serviceIds,
          p_add_on_ids: addOnIds,
          p_notes: notes || null,
        }),
      ) as Appointment;

      if (appt.status === 'pending_deposit') {
        const result = await payDeposit(appt.id);
        if (result === 'cancelled') {
          Alert.alert(
            'Your time is held',
            'We are holding this time for 15 minutes. You can pay the deposit from the Bookings tab.',
          );
        } else {
          Alert.alert('You are booked', 'Deposit received. Your appointment will show as confirmed in a moment.');
        }
      } else {
        Alert.alert('You are booked', 'See you soon!');
      }
      router.dismissTo('/bookings');
    } catch (e) {
      Alert.alert('Could not book', errorMessage(e));
      slots.reload();
    } finally {
      setBooking(false);
    }
  }

  if (provider.loading) return <Loading />;
  if (!provider.data) return <ErrorText>{provider.error}</ErrorText>;

  return (
    <Screen>
      <Stack.Screen options={{ title: provider.data.business_name }} />

      <SectionTitle>1. Services</SectionTitle>
      {provider.data.provider_services.map((o) => (
        <Card key={o.service_id} selected={serviceIds.includes(o.service_id)} onPress={() => setServiceIds(toggle(serviceIds, o.service_id))}>
          <Row style={{ justifyContent: 'space-between' }}>
            <ThemedText type="smallBold">{o.services.name}</ThemedText>
            <ThemedText type="smallBold">{money(o.price_cents)}</ThemedText>
          </Row>
          <ThemedText type="small" themeColor="textSecondary">{duration(o.duration_min)}</ThemedText>
        </Card>
      ))}

      {!!addOns.data?.length && (
        <>
          <SectionTitle>Add a little extra?</SectionTitle>
          <Row>
            {addOns.data.map((a) => (
              <Chip
                key={a.id}
                label={`${a.name} +${money(a.price_cents)}`}
                selected={addOnIds.includes(a.id)}
                onPress={() => setAddOnIds(toggle(addOnIds, a.id))}
              />
            ))}
          </Row>
        </>
      )}

      {quote.data && (
        <Card>
          {quote.data.package && (
            <ThemedText type="small" themeColor="textSecondary">
              {quote.data.package.name} applied: you save {money(quote.data.discount_cents)}
            </ThemedText>
          )}
          <Row style={{ justifyContent: 'space-between' }}>
            <ThemedText type="smallBold">Total</ThemedText>
            <ThemedText type="smallBold">{money(quote.data.total_cents)}</ThemedText>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <ThemedText type="small" themeColor="textSecondary">Estimated time</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{duration(quote.data.duration_min)}</ThemedText>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <ThemedText type="small" themeColor="textSecondary">
              Deposit today ({quote.data.deposit_percent}%)
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{money(quote.data.deposit_cents)}</ThemedText>
          </Row>
        </Card>
      )}
      <ErrorText>{quote.error}</ErrorText>

      {!!minutes && (
        <>
          <SectionTitle>2. Day</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.two }}>
            {days.map((d) => {
              const c = dayChip(d);
              return <Chip key={d} label={`${c.weekday} ${c.day}`} selected={d === day} onPress={() => setDay(d)} />;
            })}
          </ScrollView>

          <SectionTitle>3. Time</SectionTitle>
          {slots.loading && <Loading />}
          <Row>
            {slots.data?.map((s) => (
              <Chip key={s.slot_start} label={time(s.slot_start, tz)} selected={slot?.slot_start === s.slot_start} onPress={() => setSlot(s)} />
            ))}
          </Row>

          {noSlots && (
            <>
              <Empty>{provider.data.business_name} is fully booked that day.</Empty>
              {!!alternatives.data?.length && <SectionTitle>Other artists with openings</SectionTitle>}
              {alternatives.data?.map((a) => (
                <Card
                  key={a.provider_id}
                  onPress={() =>
                    router.replace({
                      pathname: '/book/[providerId]',
                      params: { providerId: a.provider_id, serviceIds: serviceIds.join(',') },
                    })
                  }>
                  <ThemedText type="smallBold">{a.business_name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    First opening {time(a.first_slot, tz)} · {a.slots_that_day} times that day
                  </ThemedText>
                </Card>
              ))}
            </>
          )}

          {slot && (
            <>
              <Field label="Notes for your artist (optional)" value={notes} onChangeText={setNotes} placeholder="Inspiration, allergies, length..." multiline />
              <Button
                title={session ? `Book and pay ${money(quote.data?.deposit_cents ?? 0)} deposit` : 'Sign in to book'}
                onPress={confirm}
                loading={booking}
              />
            </>
          )}
        </>
      )}
    </Screen>
  );
}
