import { LoadingRegion } from '@/components/LoadingSkeleton';
import { RowListSkeleton } from '@/components/RowListSkeleton';
import type { InventoryView } from './useViewPreferences';

export function InventoryListSkeleton({ view = 'list' }: { view?: InventoryView }) {
  return (
    <LoadingRegion label="Loading items…">
      <RowListSkeleton rows={6} leading variant={view === 'grid' ? 'tile' : 'compact'} />
    </LoadingRegion>
  );
}
