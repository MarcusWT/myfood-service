import { Check, MoreVertical, Trash2 } from 'lucide-react';
import { CategoryIcon } from '@/components/CategoryIcon';
import { LOCATION_ICONS } from '@/components/food-identity';
import { FreshnessBar } from '@/components/FreshnessBar';
import { ListRow } from '@/components/RowList';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { daysUntil, expiryState, urgencyOf } from '@/lib/expiry';
import { formatQuantity } from '@/lib/quantity';
import { label, type FoodItem } from './constants';
import { ItemStatusBadges } from './ItemStatusBadges';
import type { InventoryView } from './useViewPreferences';

export { ItemStatusBadges };

export type ItemAction = 'edit' | 'CONSUMED' | 'DISCARDED' | 'REMOVE';

export function ItemRow({
  item,
  view = 'list',
  busy = false,
  onAction,
}: {
  item: FoodItem;
  view?: InventoryView;
  busy?: boolean;
  onAction: (item: FoodItem, action: ItemAction) => void;
}) {
  const days = daysUntil(item.bestBefore);
  const LocationIcon = LOCATION_ICONS[item.location];
  return (
    <ListRow
      data-item-id={item.id}
      tabIndex={-1}
      variant={view === 'grid' ? 'tile' : 'compact'}
      // Kept while busy so the row is not remounted, which would drop focus.
      swipe={
        view === 'list'
          ? {
              disabled: busy,
              right: { label: 'Consumed', icon: Check, onCommit: () => onAction(item, 'CONSUMED') },
              left: {
                label: 'Discarded',
                icon: Trash2,
                onCommit: () => onAction(item, 'DISCARDED'),
              },
            }
          : undefined
      }
      urgency={urgencyOf(expiryState(days))}
      leading={<CategoryIcon category={item.category} />}
      title={item.name}
      meta={
        <>
          <span>{formatQuantity(item.quantity, item.unit, item.name)}</span>
          {'\u00a0· '}
          <span className="whitespace-nowrap">
            <LocationIcon aria-hidden="true" className="mr-1 inline size-3.5 align-text-bottom" />
            {label(item.location)}
          </span>
          {'\u00a0· '}
          <span>{label(item.category)}</span>
        </>
      }
      badges={
        <>
          <FreshnessBar days={days} />
          <ItemStatusBadges item={item} />
        </>
      }
      trailing={
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            focusableWhenDisabled
            className="data-disabled:opacity-50"
            onClick={() => onAction(item, 'CONSUMED')}
          >
            <Check aria-hidden="true" className={view === 'grid' ? undefined : 'sm:hidden'} />
            <span className={view === 'grid' ? 'sr-only' : 'sr-only sm:not-sr-only'}>
              Consumed <span className="sr-only">{item.name}</span>
            </span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`More actions for ${item.name}`}
                />
              }
            >
              <MoreVertical aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onAction(item, 'edit')}>Edit</DropdownMenuItem>
              <DropdownMenuItem disabled={busy} onClick={() => onAction(item, 'DISCARDED')}>
                Discarded
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => onAction(item, 'REMOVE')}>
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    />
  );
}
