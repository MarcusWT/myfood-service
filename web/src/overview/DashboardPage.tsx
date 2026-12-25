import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Package, Plus, ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { ExpiryBadge } from '@/components/ExpiryBadge';
import { StatCard } from '@/components/StatCard';
import { ItemFormDialog } from '@/inventory/ItemFormDialog';
import { LOCATIONS, label } from '@/inventory/constants';
import { daysUntil, expiryState, expiryText, type ExpiryState } from '@/lib/expiry';
import { formatQuantity } from '@/lib/quantity';
import { PageHeader } from '@/shell/PageHeader';
import {
  lowStockEntries,
  useAlerts,
  useAlertWindow,
  useLocationCounts,
  useShoppingSummary,
} from './api';

function expiringLabel(days: number | undefined): string {
  if (days === undefined) return 'Expiring soon';
  if (days === 0) return 'Expiring today or expired';
  return `Expiring within ${days} ${days === 1 ? 'day' : 'days'}`;
}

function SectionError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <p role="alert" className="text-sm">
        Could not load {what}.
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

export function DashboardPage() {
  const [adding, setAdding] = useState(false);
  const locations = useLocationCounts();
  const alerts = useAlerts();
  const alertWindow = useAlertWindow();
  const shopping = useShoppingSummary();
  const lowStock = lowStockEntries(shopping.data);

  const value = (v: number | undefined, failed: boolean) =>
    v !== undefined ? v : failed ? '–' : <Skeleton className="h-8 w-12" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" /> Add item
          </Button>
        }
      />
      <ItemFormDialog open={adding} onOpenChange={setAdding} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Items in stock"
          icon={Package}
          tone="primary"
          to="/inventory"
          value={value(locations.total, locations.isError)}
        />
        <StatCard
          label={expiringLabel(alertWindow.data)}
          icon={AlertTriangle}
          tone="warning"
          to="/alerts"
          value={value(alerts.data?.length, alerts.isError)}
        />
        <StatCard
          label="To buy"
          icon={ShoppingCart}
          tone="info"
          to="/shopping"
          value={value(shopping.data?.totalItems, shopping.isError)}
        />
      </div>

      <section className="space-y-2">
        <h2 className="font-medium">By location</h2>
        {locations.isError && (
          <SectionError what="location counts" onRetry={() => void locations.refetch()} />
        )}
        <ul className="grid gap-3 sm:grid-cols-3">
          {LOCATIONS.map((l) => (
            <li key={l}>
              <Link to={`/inventory?location=${l}`} className="block">
                <Card interactive size="sm">
                  <CardContent className="flex items-center justify-between">
                    <span>{label(l)}</span>
                    <span className="font-semibold tabular-nums">
                      {value(locations.counts[l], locations.errors[l])}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Soonest to expire</h2>
          <Link to="/alerts" className="text-sm underline">
            View all
          </Link>
        </div>
        {alerts.isError && <SectionError what="alerts" onRetry={() => void alerts.refetch()} />}
        {alerts.data && alerts.data.length === 0 && (
          <EmptyState
            icon={CheckCircle2}
            title="Nothing expiring soon"
            action={{ label: 'View inventory', to: '/inventory', variant: 'outline' }}
          />
        )}
        {alerts.data && alerts.data.length > 0 && (
          <ul className="space-y-1">
            {alerts.data.slice(0, 3).map((a) => {
              const days = daysUntil(a.item.bestBefore) ?? a.daysUntilExpiry;
              return (
                <li key={a.item.id}>
                  <Link
                    to={`/inventory?name=${encodeURIComponent(a.item.name)}`}
                    className="flex items-center justify-between gap-2 rounded-md border p-2 hover:bg-muted"
                  >
                    <span>{a.item.name}</span>
                    <ExpiryBadge state={expiryState(days) as Exclude<ExpiryState, 'none'>}>
                      {expiryText(days)}
                    </ExpiryBadge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Running low</h2>
        {shopping.isError && (
          <SectionError what="shopping summary" onRetry={() => void shopping.refetch()} />
        )}
        {shopping.data && lowStock.length === 0 && (
          <EmptyState icon={CheckCircle2} title="Nothing running low" />
        )}
        {lowStock.length > 0 && (
          <>
            <ul className="space-y-1">
              {lowStock.slice(0, 5).map((e, idx) => (
                <li key={`${e.name}-${idx}`} className="flex justify-between rounded-md border p-2">
                  <span>{e.name}</span>
                  {e.currentQuantity !== undefined && (
                    <span className="text-sm text-muted-foreground">
                      {formatQuantity(e.currentQuantity, e.currentUnit, e.name)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {lowStock.length > 5 && (
              <Link to="/shopping" className="text-sm underline">
                See all {lowStock.length} on the shopping list
              </Link>
            )}
          </>
        )}
      </section>
    </div>
  );
}
