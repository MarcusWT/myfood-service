import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useRemoveItem } from './api';
import type { FoodItem } from './constants';

export function ItemActionDialog({
  item,
  onClose,
}: {
  item: FoodItem | null;
  onClose: () => void;
}) {
  const remove = useRemoveItem();
  const isPending = remove.isPending;
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);
  const t = item ?? shown;

  function confirm(e: { preventDefault: () => void }) {
    e.preventDefault();
    if (!item || isPending) return;
    remove.mutate({ id: item.id, item }, { onSuccess: onClose });
  }

  return (
    <AlertDialog open={item !== null} onOpenChange={(o) => !o && !isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove permanently?</AlertDialogTitle>
          <AlertDialogDescription>
            {t && `${t.name}: This deletes the item and cannot be undone.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={isPending} onClick={confirm}>
            {isPending ? (
              <>
                <Loader2 aria-hidden className="animate-spin" /> Working…
              </>
            ) : (
              'Remove'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
