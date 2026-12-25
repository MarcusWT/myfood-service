import { MoreVertical } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { daysUntil, expiryState } from '@/lib/expiry';
import { formatQuantity } from '@/lib/quantity';
import { label, type FoodItem } from './constants';
import { ItemStatusBadges } from './ItemStatusBadges';

export { ItemStatusBadges };

export type ItemAction = 'edit' | 'CONSUMED' | 'DISCARDED' | 'REMOVE';

export function ItemRow({
  item,
  busy = false,
  onAction,
}: {
  item: FoodItem;
  busy?: boolean;
  onAction: (item: FoodItem, action: ItemAction) => void;
}) {
  const state = expiryState(daysUntil(item.bestBefore));
  return (
    <li
      data-item-id={item.id}
      tabIndex={-1}
      className={cn(
        'flex flex-col gap-2 rounded-lg border border-l-4 p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:flex-row md:items-center md:justify-between',
        state === 'expired' && 'border-l-destructive',
        state === 'today' && 'border-l-destructive',
        state === 'soon' && 'border-l-warning',
      )}
    >
      <div className="space-y-1">
        <p className="font-medium">{item.name}</p>
        <p className="text-sm text-muted-foreground">
          {formatQuantity(item.quantity, item.unit, item.name)}
        </p>
        <div className="flex flex-wrap gap-1">
          <Badge variant="outline">{label(item.location)}</Badge>
          <Badge variant="outline">{label(item.category)}</Badge>
          <ItemStatusBadges item={item} />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          focusableWhenDisabled
          className="data-disabled:opacity-50"
          onClick={() => onAction(item, 'CONSUMED')}
        >
          <span>
            Consumed <span className="sr-only">{item.name}</span>
          </span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button size="icon-sm" variant="ghost" aria-label={`More actions for ${item.name}`} />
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
      </div>
    </li>
  );
}
