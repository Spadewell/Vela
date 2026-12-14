export const SALON_TIMEZONE = 'America/New_York';

export function money(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

export function time(iso: string, timeZone = SALON_TIMEZONE): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone });
}

export function dateLabel(iso: string, timeZone = SALON_TIMEZONE): string {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone });
}

/** YYYY-MM-DD for "today plus n days" in the salon's time zone. */
export function isoDate(daysFromToday: number, timeZone = SALON_TIMEZONE): string {
  const d = new Date(Date.now() + daysFromToday * 86_400_000);
  return d.toLocaleDateString('en-CA', { timeZone }); // en-CA formats as YYYY-MM-DD
}

export function dayChip(isoDay: string): { weekday: string; day: string } {
  const d = new Date(`${isoDay}T12:00:00Z`);
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    day: d.toLocaleDateString('en-US', { day: 'numeric', timeZone: 'UTC' }),
  };
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function stars(avg: number, count: number): string {
  return count ? `★ ${Number(avg).toFixed(1)} (${count})` : 'New';
}

const STATUS_LABELS: Record<string, string> = {
  pending_deposit: 'Awaiting deposit',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No-show',
  expired: 'Expired',
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}
