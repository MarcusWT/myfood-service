import { useState } from 'react';
import { ItemActionDialog } from './ItemActionDialog';
import type { FoodItem } from './constants';
import { ItemFormDialog } from './ItemFormDialog';
import { ItemRow, type ItemAction } from './ItemRow';

type Pending = { item: FoodItem; kind: 'edit' | 'REMOVE' } | null;

export function ItemList({
  items,
  onDispose,
  pendingIds,
}: {
  items: FoodItem[];
  onDispose: (item: FoodItem, outcome: 'CONSUMED' | 'DISCARDED') => void;
  pendingIds: ReadonlySet<string>;
}) {
  const [pending, setPending] = useState<Pending>(null);
  const edit = pending?.kind === 'edit' ? pending.item : undefined;
  const remove = pending?.kind === 'REMOVE' ? pending.item : null;
  const close = () => setPending(null);

  function act(item: FoodItem, kind: ItemAction) {
    if (kind === 'CONSUMED' || kind === 'DISCARDED') onDispose(item, kind);
    else setPending({ item, kind });
  }

  return (
    <>
      <ul className="space-y-2">
        {items.map((item) => (
          <ItemRow key={item.id} item={item} busy={pendingIds.has(item.id)} onAction={act} />
        ))}
      </ul>
      <ItemFormDialog item={edit} open={!!edit} onOpenChange={(o) => !o && close()} />
      <ItemActionDialog item={remove} onClose={close} />
    </>
  );
}
