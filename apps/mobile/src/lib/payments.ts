// Pays an appointment deposit with Stripe's PaymentSheet.
// The deposit is a "direct charge" on the provider's Stripe account, so we point the SDK at that account.
import { initPaymentSheet, initStripe, presentPaymentSheet } from '@stripe/stripe-react-native';

import { supabase } from './supabase';

type DepositIntent = { clientSecret: string; stripeAccountId: string; merchantName: string };

export async function payDeposit(appointmentId: string): Promise<'paid' | 'cancelled'> {
  const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!publishableKey) throw new Error('Stripe is not configured (EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY).');

  const { data, error } = await supabase.functions.invoke<DepositIntent>('create-deposit-intent', {
    body: { appointment_id: appointmentId },
  });
  if (error || !data) throw error ?? new Error('Could not start the payment');

  await initStripe({ publishableKey, stripeAccountId: data.stripeAccountId, urlScheme: 'vela' });

  const init = await initPaymentSheet({
    paymentIntentClientSecret: data.clientSecret,
    merchantDisplayName: data.merchantName,
    returnURL: 'vela://stripe-redirect',
  });
  if (init.error) throw new Error(init.error.message);

  const result = await presentPaymentSheet();
  if (result.error) {
    if (result.error.code === 'Canceled') return 'cancelled';
    throw new Error(result.error.message);
  }
  return 'paid';
}
