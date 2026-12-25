import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Package, ShoppingCart } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { CategoryIcon } from '@/components/CategoryIcon';
import { EmptyState } from '@/components/EmptyState';
import { ListRow, RowList } from '@/components/RowList';
import { Section } from '@/components/Section';
import { StatCard } from '@/components/StatCard';
import { formatQuantity } from '@/lib/quantity';
import { PageHeader } from '@/shell/PageHeader';
import { useAddItem } from '@/shell/useAddItem';
import {
  lowStockEntries,
  useAlerts,
  useAlertWindow,
  useLocationCounts,
  useShoppingSummary,
  useWasteStats,
} from './api';
import { EatSoon } from './EatSoon';
import { LocationTiles } from './LocationTiles';
import { Onboarding } from './Onboarding';
import { SectionError } from './SectionError';
import { WasteInsight } from './WasteInsight';

function expiringLabel(days: number | undefined): string {
  if (days === undefined) return 'Expiring soon';
  if (days === 0) return 'Expiring today or expired';
  return `Expiring within ${days} ${days === 1 ? 'day' : 'days'}`;
}

function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

function eatSoonSummary(count: number): string {
  if (count === 0) return 'Nothing needs eating soon.';
  return `${count} ${count === 1 ? 'item' : 'items'} to eat soon.`;
}

export function DashboardPage() {
  const addItem = useAddItem();
  const locations = useLocationCounts();
  const alerts = useAlerts();
  const alertWindow = useAlertWindow();
  const shopping = useShoppingSummary();
  const waste = useWasteStats();
  const lowStock = lowStockEntries(shopping.data);
  // History counts too, so someone who has eaten everything is not treated as new.
  const firstRun = locations.total === 0 && waste.data?.totals.total === 0;

  const value = (v: number | undefined, failed: boolean) =>
    v !== undefined ? v : failed ? '–' : <Skeleton className="h-8 w-12" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={
          firstRun || !alerts.data
            ? `${greeting()}.`
            : `${greeting()}. ${eatSoonSummary(alerts.data.length)}`
        }
      />

      {firstRun ? (
        <Onboarding onAdd={addItem} />
      ) : (
        <>
          <EatSoon />

          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <StatCard
              label="Items in stock"
              shortLabel="In stock"
              icon={Package}
              tone="primary"
              to="/inventory"
              value={value(locations.total, locations.isError)}
            />
            <StatCard
              label={expiringLabel(alertWindow.data)}
              shortLabel="Expiring"
              icon={AlertTriangle}
              tone="warning"
              to="/alerts"
              value={value(alerts.data?.length, alerts.isError)}
            />
            <StatCard
              label="To buy"
              shortLabel="To buy"
              icon={ShoppingCart}
              tone="info"
              to="/shopping"
              value={value(shopping.data?.totalItems, shopping.isError)}
            />
          </div>

          <LocationTiles locations={locations} value={value} />
          <WasteInsight query={waste} />

          <Section title="Running low">
            {shopping.isError && (
              <SectionError what="shopping summary" onRetry={() => void shopping.refetch()} />
            )}
            {shopping.data && lowStock.length === 0 && (
              <EmptyState icon={CheckCircle2} title="Nothing running low" />
            )}
            {lowStock.length > 0 && (
              <>
                <RowList>
                  {lowStock.slice(0, 5).map((e, idx) => (
                    <ListRow
                      key={`${e.name}-${idx}`}
                      leading={<CategoryIcon category={e.category} labelled />}
                      title={e.name}
                      meta={
                        e.currentQuantity !== undefined &&
                        formatQuantity(e.currentQuantity, e.currentUnit, e.name)
                      }
                    />
                  ))}
                </RowList>
                {lowStock.length > 5 && (
                  <Link to="/shopping" className="text-sm underline">
                    See all {lowStock.length} on the shopping list
                  </Link>
                )}
              </>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
