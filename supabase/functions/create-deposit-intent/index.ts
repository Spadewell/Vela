// The client has a pending appointment. We create the deposit PaymentIntent directly on the
// provider's Stripe account (a "direct charge"), so the money goes to the provider.
import { callerClient, corsHeaders, json, stripe } from '../_shared/clients.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const caller = await callerClient(req);
  if (!caller) return json({ error: 'Sign in first' }, 401);

  const { appointment_id } = await req.json().catch(() => ({}));
  if (!appointment_id) return json({ error: 'appointment_id is required' }, 400);

  // RLS means this only finds appointments the caller can see.
  const { data: appt } = await caller.client
    .from('appointments')
    .select('id, client_id, status, deposit_cents, providers(business_name, stripe_account_id, stripe_charges_enabled)')
    .eq('id', appointment_id)
    .single();

  if (!appt || appt.client_id !== caller.user.id) return json({ error: 'Appointment not found' }, 404);
  if (appt.status !== 'pending_deposit') return json({ error: 'This appointment does not need a deposit' }, 409);

  const provider = appt.providers as unknown as {
    business_name: string; stripe_account_id: string | null; stripe_charges_enabled: boolean;
  };
  if (!provider?.stripe_account_id || !provider.stripe_charges_enabled) {
    return json({ error: 'This provider is not set up to take deposits yet' }, 409);
  }

  const intent = await stripe.paymentIntents.create(
    {
      amount: appt.deposit_cents,
      currency: 'usd',
      automatic_payment_methods: { enabled: true },
      description: `Deposit for appointment with ${provider.business_name}`,
      metadata: { appointment_id: appt.id },
    },
    { stripeAccount: provider.stripe_account_id, idempotencyKey: `vela-deposit-${appt.id}` },
  );

  return json({
    clientSecret: intent.client_secret,
    stripeAccountId: provider.stripe_account_id,
    merchantName: provider.business_name,
  });
});
