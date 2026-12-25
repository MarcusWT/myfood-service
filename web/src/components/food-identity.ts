import {
  Amphora,
  Apple,
  Archive,
  Beef,
  Carrot,
  Cookie,
  CupSoda,
  Fish,
  IceCreamCone,
  Milk,
  Package,
  Refrigerator,
  Snowflake,
  Wheat,
  type LucideIcon,
} from 'lucide-react';
import type { Category, Location } from '@/inventory/constants';

export interface CategoryIdentity {
  Icon: LucideIcon;
  tint: string;
}

// Red, amber, orange and yellow are reserved for expiry. Tailwind needs the full class strings.
export const CATEGORY_IDENTITY: Record<Category, CategoryIdentity> = {
  DAIRY: { Icon: Milk, tint: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' },
  MEAT: { Icon: Beef, tint: 'bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200' },
  SEAFOOD: { Icon: Fish, tint: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200' },
  VEGETABLES: {
    Icon: Carrot,
    tint: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  },
  FRUITS: {
    Icon: Apple,
    tint: 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950 dark:text-fuchsia-200',
  },
  GRAINS: {
    Icon: Wheat,
    tint: 'bg-stone-100 text-stone-800 dark:bg-stone-950 dark:text-stone-200',
  },
  CONDIMENTS: {
    Icon: Amphora,
    tint: 'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-200',
  },
  BEVERAGES: {
    Icon: CupSoda,
    tint: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
  },
  SNACKS: {
    Icon: Cookie,
    tint: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
  },
  FROZEN: {
    Icon: IceCreamCone,
    tint: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  },
  OTHER: {
    Icon: Package,
    tint: 'bg-slate-100 text-slate-800 dark:bg-slate-950 dark:text-slate-200',
  },
};

export const LOCATION_ICONS: Record<Location, LucideIcon> = {
  FRIDGE: Refrigerator,
  FREEZER: Snowflake,
  PANTRY: Archive,
};

export function categoryIdentity(category: string): CategoryIdentity {
  return Object.hasOwn(CATEGORY_IDENTITY, category)
    ? CATEGORY_IDENTITY[category as Category]
    : CATEGORY_IDENTITY.OTHER;
}
