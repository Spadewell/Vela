// A provider taps "Connect Stripe" in the app. We create their Stripe account once,
// then return a Stripe-hosted onboarding link. Stripe bills the provider for their own
// processing fees (fees.payer = account), so Vela pays no Connect platform fees.
import { adminClient, callerClient, corsHeaders, json, stripe } from '../_shared/clients.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const caller = await callerClient(req);
  if (!caller) return json({ error: 'Sign in first' }, 401);

  const db = adminClient();
  const { data: provider } = await db
    .from('providers')
    .select('id, business_name, stripe_account_id')
    .eq('id', caller.user.id)
    .single();
  if (!provider) return json({ error: 'Only providers can connect Stripe' }, 403);

  let accountId = provider.stripe_account_id as string | null;
  if (!accountId) {
    const account = await stripe.accounts.create(
      {
        country: 'US',
        email: caller.user.email,
        business_profile: { name: provider.business_name, mcc: '7230' }, // 7230 = beauty shops
        controller: {
          fees: { payer: 'account' },
          losses: { payments: 'stripe' },
          stripe_dashboard: { type: 'full' },
        },
        metadata: { vela_provider_id: provider.id },
      },
      { idempotencyKey: `vela-provider-${provider.id}` },
    );
    accountId = account.id;
    await db.from('providers').update({ stripe_account_id: accountId }).eq('id', provider.id);
  }

  const returnUrl = Deno.env.get('STRIPE_CONNECT_RETURN_URL') ?? 'vela://account';
  const link = await stripe.accountLinks.create({
    account: accountId,
    type: 'account_onboarding',
    refresh_url: returnUrl,
    return_url: returnUrl,
  });

  return json({ url: link.url });
});
