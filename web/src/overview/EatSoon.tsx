import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChefHat } from 'lucide-react';
import { CategoryIcon } from '@/components/CategoryIcon';
import { EmptyState } from '@/components/EmptyState';
import { ExpiryBadge } from '@/components/ExpiryBadge';
import { FreshnessBar } from '@/components/FreshnessBar';
import { ListRow, RowList } from '@/components/RowList';
import { RowListSkeleton } from '@/components/RowListSkeleton';
import { LoadingRegion } from '@/components/LoadingSkeleton';
import { Section } from '@/components/Section';
import { Button, buttonVariants } from '@/components/ui/button';
import { label } from '@/inventory/constants';
import { useDisposeRow } from '@/inventory/useDisposeRow';
import { daysUntil, expiryState, expiryText, urgencyOf, type ExpiryState } from '@/lib/expiry';
import { formatQuantity } from '@/lib/quantity';
import { useAlerts } from './api';
import { SectionError } from './SectionError';

const LIMIT = 5;

export function EatSoon() {
  const alerts = useAlerts();
  const visible = useMemo(() => alerts.data?.slice(0, LIMIT) ?? [], [alerts.data]);
  const items = useMemo(() => visible.map((a) => a.item), [visible]);
  const { dispose, pendingIds } = useDisposeRow(items, !alerts.isFetching);
  const total = alerts.data?.length ?? 0;

  return (
    <Section
      title="Eat soon"
      action={
        <Link to="/alerts" className="text-sm underline">
          {total > LIMIT ? `View all ${total}` : 'View all'}
        </Link>
      }
    >
      {alerts.isPending && (
        <LoadingRegion label="Loading items to eat soon…">
          <RowListSkeleton rows={3} leading />
        </LoadingRegion>
      )}
      {alerts.isError && <SectionError what="alerts" onRetry={() => void alerts.refetch()} />}
      {alerts.data && total === 0 && (
        <EmptyState
          icon={CheckCircle2}
          title="Nothing expiring soon"
          action={{ label: 'View inventory', to: '/inventory', variant: 'outline' }}
        />
      )}
      {visible.length > 0 && (
        <RowList>
          {visible.map(({ item, daysUntilExpiry }) => {
            const days = daysUntil(item.bestBefore) ?? daysUntilExpiry;
            const state = expiryState(days) as Exclude<ExpiryState, 'none'>;
            const busy = pendingIds.has(item.id);
            const action = (outcome: 'CONSUMED' | 'DISCARDED', text: string) => (
              <Button
                size="sm"
                variant={outcome === 'CONSUMED' ? 'outline' : 'ghost'}
                disabled={busy}
                focusableWhenDisabled
                className="data-disabled:opacity-50"
                onClick={() => void dispose(item, outcome)}
              >
                <span>
                  {text} <span className="sr-only">{item.name}</span>
                </span>
              </Button>
            );
            return (
              <ListRow
                key={item.id}
                data-item-id={item.id}
                data-leaving={busy || undefined}
                tabIndex={-1}
                to={`/inventory?name=${encodeURIComponent(item.name)}`}
                urgency={urgencyOf(state)}
                leading={<CategoryIcon category={item.category} labelled />}
                title={item.name}
                meta={`${label(item.location)} · ${formatQuantity(item.quantity, item.unit, item.name)}`}
                indicator={<FreshnessBar days={days} />}
                badges={<ExpiryBadge state={state}>{expiryText(days)}</ExpiryBadge>}
                trailing={
                  <div className="flex flex-wrap justify-end gap-2">
                    {action('CONSUMED', 'Consumed')}
                    {action('DISCARDED', 'Discarded')}
                    {/* Expired items are never sent to the recipe provider. */}
                    {days >= 0 && (
                      <Link
                        to={`/recipes?item=${encodeURIComponent(item.name)}`}
                        className={buttonVariants({ size: 'sm', variant: 'ghost' })}
                      >
                        <ChefHat aria-hidden="true" />
                        <span>
                          Recipe <span className="sr-only">for {item.name}</span>
                        </span>
                      </Link>
                    )}
                  </div>
                }
              />
            );
          })}
        </RowList>
      )}
    </Section>
  );
}
