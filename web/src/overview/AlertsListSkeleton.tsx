import { LoadingRegion } from '@/components/LoadingSkeleton';
import { RowListSkeleton } from '@/components/RowListSkeleton';

export function AlertsListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <LoadingRegion label="Loading alerts…">
      <RowListSkeleton rows={rows} leading />
    </LoadingRegion>
  );
}
