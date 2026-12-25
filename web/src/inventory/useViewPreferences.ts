import { useState } from 'react';
import type { GroupBy } from './grouping';

export type InventoryView = 'list' | 'grid';

export const VIEW_KEY = 'myfood.inventoryView';

interface Preferences {
  view: InventoryView;
  group: GroupBy;
}

function read(): Preferences {
  let stored: Partial<Preferences> | null = null;
  try {
    stored = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null') as Partial<Preferences> | null;
  } catch {
    // Unavailable or corrupt storage falls back to the defaults.
  }
  const group = stored?.group;
  return {
    view: stored?.view === 'grid' ? 'grid' : 'list',
    group: group === 'expiry' || group === 'location' ? group : 'none',
  };
}

export function useViewPreferences() {
  const [prefs, setPrefs] = useState(read);

  function save(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      localStorage.setItem(VIEW_KEY, JSON.stringify(next));
    } catch {
      // The choice still applies until the page is left.
    }
  }

  return {
    ...prefs,
    setView: (view: InventoryView) => save({ view }),
    setGroup: (group: GroupBy) => save({ group }),
  };
}
