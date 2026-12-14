// Receives Stripe events for connected accounts.
// - payment_intent.succeeded: the deposit is paid, so confirm the appointment.
// - account.updated: keep providers.stripe_charges_enabled in sync after onboarding.
// Set it up in Stripe as a Connect webhook ("Events on connected accounts").
import Stripe from 'npm:stripe@23';
import { adminClient, json, stripe } from '../_shared/clients.ts';

const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(async (req) => {
  const signature = req.headers.get('Stripe-Signature');
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body, signature ?? '', Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '', undefined, cryptoProvider,
    );
  } catch (err) {
    return json({ error: `Bad signature: ${(err as Error).message}` }, 400);
  }

  const db = adminClient();

  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object as Stripe.PaymentIntent;
    const appointmentId = intent.metadata?.appointment_id;
    if (!appointmentId || !event.account) return json({ ignored: true });

    await db.from('payments').upsert(
      {
        appointment_id: appointmentId,
        stripe_payment_intent_id: intent.id,
        stripe_account_id: event.account,
        amount_cents: intent.amount_received,
        status: intent.status,
      },
      { onConflict: 'stripe_payment_intent_id' },
    );

    // 'expired' is included: a client who paid a few seconds after the hold ran out still gets the slot
    // if nobody else took it. If someone did, the database refuses and we refund.
    const { data: confirmed, error } = await db
      .from('appointments')
      .update({ status: 'confirmed' })
      .eq('id', appointmentId)
      .in('status', ['pending_deposit', 'expired'])
      .select('id');

    if (error || !confirmed?.length) {
      // Slot was taken, or the appointment was cancelled before payment landed. Give the money back.
      const { data: current } = await db.from('appointments').select('status').eq('id', appointmentId).single();
      if (current?.status !== 'confirmed') {
        await stripe.refunds.create(
          { payment_intent: intent.id, metadata: { reason: 'appointment_unavailable' } },
          { stripeAccount: event.account, idempotencyKey: `vela-refund-${intent.id}` },
        );
        await db.from('appointments')
          .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
          .eq('id', appointmentId)
          .neq('status', 'cancelled');
      }
    }
  }

  if (event.type === 'account.updated') {
    const account = event.data.object as Stripe.Account;
    await db.from('providers')
      .update({ stripe_charges_enabled: account.charges_enabled })
      .eq('stripe_account_id', account.id);
  }

  return json({ received: true });
});
