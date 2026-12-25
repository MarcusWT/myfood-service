import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { createElement, Fragment } from 'react';
import { api } from '@/api/client';
import { ApiError } from '@/api/errors';
import { session } from '@/auth/session';
import { toastError, toastSuccess } from '@/lib/toast';
import type { FoodItem } from './constants';

export interface ListParams {
  location?: string;
  category?: string;
  name?: string;
  page: number;
  limit?: number;
}
export const PAGE_SIZE = 20;

export interface CreateInput {
  name: string;
  quantity: number;
  unit: FoodItem['unit'];
  location: FoodItem['location'];
  category: FoodItem['category'];
  bestBefore: string;
  notes?: string;
  minimumQuantity?: number;
}
export type UpdateInput = Partial<Omit<CreateInput, 'notes' | 'minimumQuantity'>> & {
  notes?: string | null;
  minimumQuantity?: number | null;
};

export function useFoodItems(p: ListParams) {
  return useQuery({
    queryKey: ['food-items', p],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data } = await api.GET('/food-items', {
        params: {
          query: {
            location: (p.location || undefined) as FoodItem['location'] | undefined,
            category: (p.category || undefined) as FoodItem['category'] | undefined,
            name: p.name || undefined,
            page: p.page,
            limit: p.limit ?? PAGE_SIZE,
          },
        },
      });
      return data!;
    },
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    qc.removeQueries({ queryKey: ['recipes'] });
    return Promise.all(
      ['food-items', 'alerts', 'shopping', 'stats'].map((key) =>
        qc.invalidateQueries({ queryKey: [key] }),
      ),
    );
  };
}

// A request can finish after logout or a 401. Its toasts and Undo name the previous user's items,
// so nothing is shown or sent once the token differs from the one the mutation started with.
const startSession = () => ({ token: session.getToken() });
const sameSession = (started: { token: string | null } | undefined) =>
  !!started && session.getToken() === started.token;

function sessionUndo(started: { token: string | null }, undo: () => Promise<void>) {
  return async () => {
    if (!sameSession(started)) return;
    try {
      await undo();
    } catch (e) {
      if (sameSession(started)) throw e;
    }
  };
}

interface HookOptions {
  quietErrors?: boolean;
}

export function toCreateInput(item: FoodItem): CreateInput {
  return {
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    location: item.location,
    category: item.category,
    bestBefore: item.bestBefore as string,
    ...(item.notes ? { notes: item.notes } : {}),
    ...(item.minimumQuantity !== undefined && item.minimumQuantity !== null
      ? { minimumQuantity: item.minimumQuantity }
      : {}),
  };
}

export function useCreateItem({ quietErrors }: HookOptions = {}) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: CreateInput) => api.POST('/food-items', { body }),
    onMutate: startSession,
    onSuccess: (_d, body, started) => {
      invalidate();
      if (!sameSession(started)) return;
      toastSuccess(`Added "${body.name}"`);
    },
    onError: (e, _v, started) => {
      if (!quietErrors && sameSession(started)) toastError(e);
    },
  });
}

export function useUpdateItem({ quietErrors }: HookOptions = {}) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; name: string; body: UpdateInput; previous?: UpdateInput }) =>
      api.PATCH('/food-items/{id}', { params: { path: { id: v.id } }, body: v.body }),
    onMutate: startSession,
    onSuccess: (_d, v, started) => {
      invalidate();
      if (!started || !sameSession(started)) return;
      const canUndo = v.previous && Object.keys(v.previous).length > 0 && !('bestBefore' in v.body);
      toastSuccess(`Updated "${v.name}"`, {
        undo: canUndo
          ? sessionUndo(started, async () => {
              await api.PATCH('/food-items/{id}', {
                params: { path: { id: v.id } },
                body: v.previous!,
              });
              invalidate();
            })
          : undefined,
      });
    },
    onError: (e, _v, started) => {
      if (!quietErrors && sameSession(started)) toastError(e);
    },
  });
}

interface DisposeInput {
  id: string;
  name: string;
  outcome: 'CONSUMED' | 'DISCARDED';
}

export function useDisposeItem({ onRestored }: { onRestored?: (id: string) => void } = {}) {
  const invalidate = useInvalidate();

  function offerUndo(v: DisposeInput, message: string, started: { token: string | null }) {
    const verb = v.outcome === 'CONSUMED' ? 'consumed' : 'discarded';
    toastSuccess(message, {
      // No History screen yet, so a timed Undo would be the only way back (WCAG 2.2.1).
      duration: Infinity,
      undoLabel: createElement(
        Fragment,
        null,
        'Undo',
        createElement('span', { className: 'sr-only' }, ` marking ${v.name} as ${verb}`),
      ),
      description: createElement('span', { className: 'sr-only' }, 'Press Alt+T to reach Undo.'),
      undo: sessionUndo(started, async () => {
        try {
          await api.POST('/food-items/{id}/restore', { params: { path: { id: v.id } } });
          if (!sameSession(started)) return;
          toastSuccess(`Restored "${v.name}"`);
          onRestored?.(v.id);
        } catch (e) {
          if (!sameSession(started)) return;
          const status = e instanceof ApiError ? e.status : undefined;
          if (status === 404) toastError(new Error(`"${v.name}" can no longer be restored.`));
          else if (status !== 401) {
            toastError(e, 'Could not undo.');
            offerUndo(v, message, started);
          }
        }
        await invalidate();
      }),
    });
  }

  return useMutation({
    mutationFn: (v: DisposeInput) =>
      api.POST('/food-items/{id}/dispose', {
        params: { path: { id: v.id } },
        body: { outcome: v.outcome },
      }),
    onMutate: startSession,
    onSuccess: (_d, v, started) => {
      if (started && sameSession(started)) {
        const verb = v.outcome === 'CONSUMED' ? 'consumed' : 'discarded';
        offerUndo(v, `Marked "${v.name}" as ${verb}`, started);
      }
      return invalidate();
    },
    onError: (e, _v, started) => {
      if (sameSession(started)) toastError(e);
      return invalidate();
    },
  });
}

export function useRemoveItem() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; item: FoodItem }) =>
      api.DELETE('/food-items/{id}', { params: { path: { id: v.id } } }),
    onMutate: startSession,
    onSuccess: (_d, { item }, started) => {
      invalidate();
      if (!started || !sameSession(started)) return;
      const restorable = !!item.bestBefore && new Date(item.bestBefore).getTime() > Date.now();
      toastSuccess(`Removed "${item.name}"`, {
        undo: restorable
          ? sessionUndo(started, async () => {
              await api.POST('/food-items', { body: toCreateInput(item) });
              invalidate();
            })
          : undefined,
      });
    },
    onError: (e, _v, started) => {
      if (sameSession(started)) toastError(e);
    },
  });
}
