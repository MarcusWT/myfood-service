import { Fragment, useState } from 'react';
import { RowGrid, RowList } from '@/components/RowList';
import { Section } from '@/components/Section';
import { ItemActionDialog } from './ItemActionDialog';
import type { FoodItem } from './constants';
import { ItemFormDialog } from './ItemFormDialog';
import { ItemRow, type ItemAction } from './ItemRow';
import type { ItemGroup } from './grouping';
import type { InventoryView } from './useViewPreferences';

type Pending = { item: FoodItem; kind: 'edit' | 'REMOVE' } | null;

export function ItemList({
  groups,
  view,
  showCounts,
  onDispose,
  pendingIds,
}: {
  groups: ItemGroup[];
  view: InventoryView;
  /** Only when every matching item is on screen, so a count is never partial. */
  showCounts: boolean;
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

  const List = view === 'grid' ? RowGrid : RowList;
  const list = (items: FoodItem[]) => (
    <List>
      {items.map((item) => (
        <ItemRow
          key={item.id}
          item={item}
          view={view}
          busy={pendingIds.has(item.id)}
          onAction={act}
        />
      ))}
    </List>
  );

  return (
    <>
      <div className="space-y-4">
        {groups.map((g) =>
          g.title === null ? (
            <Fragment key={g.key}>{list(g.items)}</Fragment>
          ) : (
            <Section key={g.key} title={showCounts ? `${g.title} (${g.items.length})` : g.title}>
              {list(g.items)}
            </Section>
          ),
        )}
      </div>
      <ItemFormDialog item={edit} open={!!edit} onOpenChange={(o) => !o && close()} />
      <ItemActionDialog item={remove} onClose={close} />
    </>
  );
}
