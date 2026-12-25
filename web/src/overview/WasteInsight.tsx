import { Section } from '@/components/Section';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { label } from '@/inventory/constants';
import type { useWasteStats, WasteStats } from './api';
import { SectionError } from './SectionError';

function headline({ discarded, total, wasteRate }: WasteStats['totals']): string {
  if (total === 0) return 'Mark items Consumed or Discarded to see how much you waste.';
  const items = `${total} ${total === 1 ? 'item' : 'items'}`;
  if (discarded === 0) return `Nothing wasted: you used all ${items} in the last 90 days.`;
  const percent = Math.round(wasteRate * 100) || '<1';
  return `You discarded ${discarded} of ${items} (${percent}%) in the last 90 days.`;
}

function Insight({ stats }: { stats: WasteStats }) {
  const { totals, byCategory } = stats;
  const worst = byCategory.reduce<WasteStats['byCategory'][number] | undefined>(
    (max, c) => (c.discarded > (max?.discarded ?? 0) ? c : max),
    undefined,
  );
  return (
    <Card size="sm">
      <CardContent className="space-y-2">
        <p>{headline(totals)}</p>
        {totals.total > 0 && (
          <span aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-track">
            <span className="bg-primary" style={{ width: `${(1 - totals.wasteRate) * 100}%` }} />
          </span>
        )}
        {worst && <p className="type-meta">Most often: {label(worst.category)}</p>}
      </CardContent>
    </Card>
  );
}

export function WasteInsight({ query }: { query: ReturnType<typeof useWasteStats> }) {
  return (
    <Section title="Food waste">
      {query.isPending && <Skeleton className="h-16 w-full rounded-xl" />}
      {query.isError && <SectionError what="waste stats" onRetry={() => void query.refetch()} />}
      {query.data && <Insight stats={query.data} />}
    </Section>
  );
}
