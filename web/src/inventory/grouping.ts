import { daysUntil, EXPIRING_SOON_DAYS } from '@/lib/expiry';
import { label, LOCATIONS, type FoodItem } from './constants';

export type GroupBy = 'none' | 'expiry' | 'location';

export interface ItemGroup {
  key: string;
  title: string | null;
  items: FoodItem[];
}

const EXPIRY_BUCKETS: { key: string; title: string; max: number }[] = [
  { key: 'expired', title: 'Expired', max: -1 },
  { key: 'today', title: 'Today', max: 0 },
  { key: 'soon', title: `Next ${EXPIRING_SOON_DAYS} days`, max: EXPIRING_SOON_DAYS },
  { key: 'week', title: `In ${EXPIRING_SOON_DAYS + 1}–7 days`, max: 7 },
  { key: 'later', title: 'Later', max: Infinity },
];

/** Keeps the server's order within each group and omits empty groups. */
export function groupItems(items: FoodItem[], by: GroupBy, now = new Date()): ItemGroup[] {
  if (by === 'none') return [{ key: 'all', title: null, items }];
  if (by === 'location') {
    return LOCATIONS.map((l) => ({
      key: l,
      title: label(l),
      items: items.filter((i) => i.location === l),
    })).filter((g) => g.items.length > 0);
  }
  const bucketOf = (item: FoodItem) => {
    const days = daysUntil(item.bestBefore, now);
    return days === null ? 'none' : EXPIRY_BUCKETS.find((b) => days <= b.max)?.key;
  };
  return [...EXPIRY_BUCKETS, { key: 'none', title: 'No best-before date' }]
    .map(({ key, title }) => ({ key, title, items: items.filter((i) => bucketOf(i) === key) }))
    .filter((g) => g.items.length > 0);
}
