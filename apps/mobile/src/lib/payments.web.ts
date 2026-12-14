// Stripe's React Native SDK doesn't run on the web build. Deposits are paid in the mobile app.
export async function payDeposit(_appointmentId: string): Promise<'paid' | 'cancelled'> {
  throw new Error('Please pay your deposit in the Vela mobile app.');
}
