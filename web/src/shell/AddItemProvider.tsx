import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { AddItemContext } from './useAddItem';

const loadDialog = () => import('@/inventory/ItemFormDialog');
const ItemFormDialog = lazy(() => loadDialog().then((m) => ({ default: m.ItemFormDialog })));

export function AddItemProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const show = useCallback(() => {
    setUsed(true);
    setOpen(true);
  }, []);

  // Kept out of the main bundle, but fetched early so it opens at once, even if offline later.
  useEffect(() => {
    loadDialog().catch(() => {});
  }, []);

  return (
    <AddItemContext.Provider value={show}>
      {children}
      {used && (
        <Suspense>
          <ItemFormDialog open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </AddItemContext.Provider>
  );
}
