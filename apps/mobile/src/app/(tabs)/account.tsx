// Account tab: profile, sign out, and artist tools (hours, services, Stripe payouts).
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Empty, Heading, Screen, SectionTitle } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Provider } from '@/lib/types';
import { unwrap, useQuery } from '@/lib/use-query';

export default function AccountScreen() {
  const { session, profile } = useAuth();
  const isProvider = profile?.role === 'provider';
  const [connecting, setConnecting] = useState(false);

  const provider = useQuery(async () => {
    if (!isProvider || !session) return null;
    return unwrap(
      await supabase.from('providers').select('is_approved, stripe_account_id, stripe_charges_enabled').eq('id', session.user.id).single(),
    ) as Pick<Provider, 'stripe_charges_enabled'> & { is_approved: boolean; stripe_account_id: string | null };
  }, [isProvider, session?.user.id]);

  async function connectStripe() {
    setConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke<{ url: string }>('stripe-connect-onboard');
      if (error || !data) throw error ?? new Error('No link returned');
      await WebBrowser.openAuthSessionAsync(data.url, 'vela://account');
      provider.reload();
    } catch (e) {
      Alert.alert('Could not open Stripe', errorMessage(e));
    } finally {
      setConnecting(false);
    }
  }

  if (!session) {
    return (
      <Screen>
        <Heading>Account</Heading>
        <Empty>Sign in to book and manage appointments.</Empty>
        <Button title="Sign in or create an account" onPress={() => router.push('/sign-in')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Heading sub={session.user.email}>{profile?.full_name || 'Account'}</Heading>

      {isProvider && (
        <>
          <SectionTitle>Your studio</SectionTitle>
          {provider.data && !provider.data.is_approved && (
            <Card>
              <ThemedText type="small">The salon is reviewing your profile. Clients will see you once it&apos;s approved.</ThemedText>
            </Card>
          )}
          <Button title="Set my hours" variant="secondary" onPress={() => router.push('/provider-hours')} />
          <Button title="My services and prices" variant="secondary" onPress={() => router.push('/provider-services')} />
          <Card>
            <ThemedText type="smallBold">Deposits and payouts</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {provider.data?.stripe_charges_enabled
                ? 'Stripe is connected. Deposits go straight to your account.'
                : 'Connect Stripe so clients can pay you deposits directly.'}
            </ThemedText>
            {!provider.data?.stripe_charges_enabled && (
              <Button
                title={provider.data?.stripe_account_id ? 'Finish Stripe setup' : 'Connect Stripe'}
                onPress={connectStripe}
                loading={connecting}
              />
            )}
          </Card>
        </>
      )}

      <Button title="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
