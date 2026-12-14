// Sends a push reminder about 24 hours before each confirmed appointment.
// Runs every 15 minutes from pg_cron (see docs/SETUP.md). The caller must send the CRON_SECRET.
import { adminClient, json } from '../_shared/clients.ts';

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) {
    return json({ error: 'Forbidden' }, 403);
  }

  const db = adminClient();
  const now = Date.now();
  const { data: due, error } = await db
    .from('appointments')
    .select('id, starts_at, client:profiles!appointments_client_id_fkey(expo_push_token), providers(business_name, timezone)')
    .eq('status', 'confirmed')
    .is('reminder_sent_at', null)
    .gt('starts_at', new Date(now + 2 * 3600_000).toISOString()) // skip last-minute bookings
    .lte('starts_at', new Date(now + 24 * 3600_000).toISOString());
  if (error) return json({ error: error.message }, 500);

  const messages = [];
  for (const appt of due ?? []) {
    const token = (appt.client as unknown as { expo_push_token: string | null })?.expo_push_token;
    const provider = appt.providers as unknown as { business_name: string; timezone: string };
    if (!token) continue;
    const when = new Date(appt.starts_at).toLocaleString('en-US', {
      weekday: 'long', hour: 'numeric', minute: '2-digit', timeZone: provider.timezone,
    });
    messages.push({
      to: token,
      title: 'See you tomorrow',
      body: `Your appointment with ${provider.business_name} is ${when}.`,
      data: { appointmentId: appt.id },
    });
  }

  if (messages.length) {
    // Expo's push service is free. It accepts up to 100 messages per request.
    for (let i = 0; i < messages.length; i += 100) {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages.slice(i, i + 100)),
      });
    }
  }

  const ids = (due ?? []).map((a) => a.id);
  if (ids.length) {
    await db.from('appointments').update({ reminder_sent_at: new Date().toISOString() }).in('id', ids);
  }
  return json({ checked: ids.length, sent: messages.length });
});
