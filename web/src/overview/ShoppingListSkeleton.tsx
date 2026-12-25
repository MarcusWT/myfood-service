import { LoadingRegion } from '@/components/LoadingSkeleton';
import { RowListSkeleton } from '@/components/RowListSkeleton';
import { Skeleton } from '@/components/ui/skeleton';

export function ShoppingListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <LoadingRegion label="Loading shopping list…">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-5 w-24" />
        </div>
        <RowListSkeleton rows={rows} />
      </div>
    </LoadingRegion>
  );
}
