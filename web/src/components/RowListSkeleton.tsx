import { RowGrid, RowList } from '@/components/RowList';
import { Skeleton } from '@/components/ui/skeleton';

export function RowListSkeleton({
  rows = 3,
  leading = false,
  variant = 'default',
}: {
  rows?: number;
  leading?: boolean;
  variant?: 'default' | 'compact' | 'tile';
}) {
  if (variant === 'tile') {
    return (
      <RowGrid>
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="space-y-2 rounded-xl bg-card p-3 ring-1 ring-border">
            {leading && <Skeleton className="size-10 rounded-lg" />}
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </li>
        ))}
      </RowGrid>
    );
  }
  return (
    <RowList>
      {Array.from({ length: rows }, (_, i) => (
        <li
          key={i}
          className={`flex items-center gap-3 border-l-4 border-l-transparent px-3 ${
            variant === 'compact' ? 'py-1.5' : 'py-3'
          }`}
        >
          {leading && <Skeleton className="size-10 shrink-0 rounded-lg" />}
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-5 w-20 rounded-4xl" />
        </li>
      ))}
    </RowList>
  );
}
