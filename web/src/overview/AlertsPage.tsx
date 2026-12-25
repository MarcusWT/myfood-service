import { useSearchParams } from 'react-router-dom';
import { CategoryIcon } from '@/components/CategoryIcon';
import { EmptyState } from '@/components/EmptyState';
import { LOCATION_ICONS } from '@/components/food-identity';
import { FreshnessBar } from '@/components/FreshnessBar';
import { AllFreshArt } from '@/components/illustrations';
import { ListRow, RowList } from '@/components/RowList';
import { ExpiryBadge } from '@/components/ExpiryBadge';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { useAlerts, useAlertWindow } from './api';
import { AlertsListSkeleton } from './AlertsListSkeleton';
import { label } from '@/inventory/constants';
import { daysUntil, expiryState, expiryText, urgencyOf, type ExpiryState } from '@/lib/expiry';
import { formatQuantity } from '@/lib/quantity';
import { PageHeader } from '@/shell/PageHeader';

type BadgeState = Exclude<ExpiryState, 'none'>;

const DAY_OPTIONS = [1, 3, 7, 14, 30];

export function AlertsPage() {
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get('withinDays'));
  const explicit = Number.isInteger(raw) && raw >= 1 && raw <= 3650 ? raw : undefined;
  const saved = useAlertWindow().data;
  const selected = explicit ?? saved;
  const options = [...new Set([...DAY_OPTIONS, saved, explicit])]
    .filter((d): d is number => d !== undefined)
    .sort((a, b) => a - b);
  const { data, isLoading, isError } = useAlerts(explicit);

  return (
    <div className="space-y-4">
      <PageHeader title="Expiry alerts" />
      <div className="flex items-center gap-2">
        <Label htmlFor="within">Expiring within</Label>
        <NativeSelect
          id="within"
          value={selected ?? ''}
          onChange={(e) =>
            // Picking the saved value goes back to following the setting.
            setParams(Number(e.target.value) === saved ? {} : { withinDays: e.target.value })
          }
        >
          {selected === undefined && (
            <option value="" disabled>
              Default
            </option>
          )}
          {options.map((d) => (
            <option key={d} value={d}>
              {d === 0 ? 'Today or expired' : `${d} ${d === 1 ? 'day' : 'days'}`}
            </option>
          ))}
        </NativeSelect>
      </div>
      {isLoading && <AlertsListSkeleton />}
      {isError && <p role="alert">Could not load alerts.</p>}
      {data && data.length === 0 && (
        <EmptyState
          illustration={AllFreshArt}
          title="Nothing is expiring"
          description={
            selected === undefined
              ? 'No items are expiring soon.'
              : selected === 0
                ? 'No items expire today or have expired.'
                : `No items expire within ${selected} ${selected === 1 ? 'day' : 'days'}.`
          }
          action={{ label: 'View inventory', to: '/inventory', variant: 'outline' }}
        />
      )}
      {!!data?.length && (
        <RowList>
          {data.map((a) => {
            const days = daysUntil(a.item.bestBefore) ?? a.daysUntilExpiry;
            const state = expiryState(days) as BadgeState;
            const LocationIcon = LOCATION_ICONS[a.item.location];
            return (
              <ListRow
                key={a.item.id}
                urgency={urgencyOf(state)}
                leading={<CategoryIcon category={a.item.category} labelled />}
                title={a.item.name}
                meta={
                  <>
                    <LocationIcon
                      aria-hidden="true"
                      className="mr-1 inline size-3.5 align-[-2px]"
                    />
                    {label(a.item.location)} ·{' '}
                    {formatQuantity(a.item.quantity, a.item.unit, a.item.name)}
                  </>
                }
                indicator={<FreshnessBar days={days} />}
                trailing={<ExpiryBadge state={state}>{expiryText(days)}</ExpiryBadge>}
              />
            );
          })}
        </RowList>
      )}
    </div>
  );
}
