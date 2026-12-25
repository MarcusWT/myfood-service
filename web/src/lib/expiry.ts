export const EXPIRING_SOON_DAYS = 3;

export type ExpiryState = 'none' | 'expired' | 'today' | 'soon' | 'ok';

export function daysUntil(iso: string | null, now = new Date()): number | null {
  if (!iso) return null;
  // Local calendar days. Comparing them as UTC midnights keeps DST changes out of the count.
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return (day(new Date(iso)) - day(now)) / 86_400_000;
}

export function expiryState(days: number | null, soonDays = EXPIRING_SOON_DAYS): ExpiryState {
  if (days === null || Number.isNaN(days)) return 'none';
  if (days < 0) return 'expired';
  if (days === 0) return 'today';
  return days <= soonDays ? 'soon' : 'ok';
}

export function expiryText(days: number): string {
  if (days === -1) return 'Expired yesterday';
  if (days < 0) return `Expired ${Math.abs(days)} days ago`;
  if (days === 0) return 'Expires today';
  return days === 1 ? 'Expires tomorrow' : `Expires in ${days} days`;
}

export type Urgency = 'none' | 'soon' | 'urgent';

export function urgencyOf(state: ExpiryState): Urgency {
  if (state === 'expired' || state === 'today') return 'urgent';
  return state === 'soon' ? 'soon' : 'none';
}
