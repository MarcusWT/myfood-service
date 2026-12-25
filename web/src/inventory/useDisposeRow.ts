import { useEffect, useRef, useState } from 'react';
import { useDisposeItem } from './api';
import type { FoodItem } from './constants';

type FocusTarget = { id: string; index: number; kind: 'departed' | 'returned' };

const row = (id: string) => document.querySelector<HTMLElement>(`li[data-item-id="${id}"]`);

/** One-tap dispose that guards against double taps and keeps focus somewhere sensible. */
export function useDisposeRow(items: FoodItem[], settled: boolean) {
  const inFlight = useRef(new Set<string>());
  const target = useRef<FocusTarget | null>(null);
  // Sonner hands focus back to wherever we last put it once its toast closes.
  const moved = useRef<HTMLElement | null>(null);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const { mutateAsync } = useDisposeItem({
    onRestored: (id) => {
      target.current = { id, index: 0, kind: 'returned' };
    },
  });

  async function dispose(item: FoodItem, outcome: 'CONSUMED' | 'DISCARDED') {
    if (inFlight.current.has(item.id)) return;
    inFlight.current.add(item.id);
    setPendingIds(new Set(inFlight.current));
    const index = items.findIndex((i) => i.id === item.id);
    target.current = { id: item.id, index, kind: 'departed' };
    try {
      // mutate()'s per-call callbacks only fire for the latest call.
      await mutateAsync({ id: item.id, name: item.name, outcome });
    } catch {
      if (target.current?.id === item.id) target.current = null;
    } finally {
      inFlight.current.delete(item.id);
      setPendingIds(new Set(inFlight.current));
    }
  }

  useEffect(() => {
    const t = target.current;
    if (!t || !settled) return;
    const present = items.some((i) => i.id === t.id);
    if (present !== (t.kind === 'returned')) return;
    target.current = null;
    const active = document.activeElement;
    const free =
      !active ||
      active === document.body ||
      active === moved.current ||
      !!active.closest(`li[data-item-id="${t.id}"], [data-sonner-toaster]`);
    if (!free) return;
    const next = items[t.index] ?? items[t.index - 1];
    const el =
      t.kind === 'returned'
        ? row(t.id)
        : ((next && row(next.id)) ?? document.getElementById('main-content'));
    // Leaving the toaster makes Sonner restore the old focus, so leave before focusing.
    if (active instanceof HTMLElement && active.closest('[data-sonner-toaster]')) active.blur();
    el?.focus();
    moved.current = el;
  }, [items, settled]);

  return { dispose, pendingIds };
}
