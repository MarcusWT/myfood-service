import { useEffect, useMemo } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { EmptyShelfArt, NoResultsArt } from '@/components/illustrations';
import { Pagination } from '@/components/Pagination';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/shell/PageHeader';
import { useAddItem } from '@/shell/useAddItem';
import { PAGE_SIZE, useFoodItems } from './api';
import type { FoodItem } from './constants';
import { groupItems } from './grouping';
import { InventoryToolbar } from './InventoryToolbar';
import { InventoryListSkeleton } from './InventoryListSkeleton';
import { ItemList } from './ItemList';
import { useDisposeRow } from './useDisposeRow';
import { useInventoryFilters } from './useInventoryFilters';
import { useViewPreferences } from './useViewPreferences';

const NO_ITEMS: FoodItem[] = [];
// The server cannot sort by location, so grouping by it asks for the largest page it allows.
const LOCATION_PAGE_SIZE = 100;

export function InventoryPage() {
  const f = useInventoryFilters();
  const addItem = useAddItem();
  const { view, group, setView, setGroup } = useViewPreferences();
  const limit = group === 'location' ? LOCATION_PAGE_SIZE : PAGE_SIZE;
  const { data, isPending, isError, isPlaceholderData, isFetching, refetch } = useFoodItems({
    ...f.filters,
    limit,
  });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / limit)) : 1;
  const total = data?.total;
  const outOfRange =
    !!data && !isPlaceholderData && data.total > 0 && data.data.length === 0 && f.filters.page > 1;
  const { setPage } = f;
  useEffect(() => {
    if (outOfRange) setPage(totalPages);
  }, [outOfRange, totalPages, setPage]);
  const items = data?.data ?? NO_ITEMS;
  const groups = useMemo(() => groupItems(items, group), [items, group]);
  // Focus after a disposal follows what is on screen, not the order the server sent.
  const ordered = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const { dispose, pendingIds } = useDisposeRow(
    ordered,
    !isFetching && !isPlaceholderData && !outOfRange,
  );
  const countText =
    total === undefined
      ? ''
      : `${total} ${total === 1 ? 'item' : 'items'}${f.hasActiveFilters ? ' matching filters' : ''}`;

  return (
    <div className="space-y-4">
      <PageHeader title="Inventory" />
      <InventoryToolbar
        filters={f}
        view={view}
        onViewChange={setView}
        group={group}
        onGroupChange={(g) => {
          setGroup(g);
          setPage(1);
        }}
        total={total}
      />

      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
        {countText}
      </p>

      {isPending && <InventoryListSkeleton view={view} />}
      {isError && (
        <div role="alert">
          <p>Could not load items.</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}
      {data &&
        !outOfRange &&
        data.data.length === 0 &&
        (f.hasActiveFilters ? (
          <EmptyState
            illustration={NoResultsArt}
            title="No items match your filters"
            action={{ label: 'Clear filters', onClick: f.clear, variant: 'outline' }}
          />
        ) : (
          <EmptyState
            illustration={EmptyShelfArt}
            title="Your inventory is empty"
            action={{ label: 'Add your first item', onClick: addItem }}
          />
        ))}
      {data && data.data.length > 0 && (
        <div
          aria-busy={isPlaceholderData || undefined}
          className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}
        >
          {group === 'location' && totalPages > 1 && (
            <p className="type-meta mb-2">
              Grouped within this page only. Other pages may have more items in these locations.
            </p>
          )}
          <ItemList
            groups={groups}
            view={view}
            showCounts={totalPages === 1}
            onDispose={dispose}
            pendingIds={pendingIds}
          />
        </div>
      )}
      {data && totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-3">
          <Pagination
            page={f.filters.page}
            totalPages={totalPages}
            onPageChange={f.setPage}
            disabled={isPlaceholderData}
          />
          <span className="text-sm">
            Page {f.filters.page} of {totalPages}
          </span>
        </div>
      )}
    </div>
  );
}
