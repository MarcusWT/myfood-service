import { ExpiryBadge } from '@/components/ExpiryBadge';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { formatDate } from '@/lib/date';
import { daysUntil, expiryState, expiryText } from '@/lib/expiry';
import type { FoodItem } from './constants';

/** The row's single expiry phrase; the date is available on hover, tap or keyboard. */
export function ItemExpiry({ item }: { item: FoodItem }) {
  const days = daysUntil(item.bestBefore);
  const state = expiryState(days);
  if (days === null || state === 'none' || !item.bestBefore) {
    return <span className="text-xs text-muted-foreground">No best-before date</span>;
  }
  const date = formatDate(item.bestBefore);
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={200}
        render={
          <ExpiryBadge
            state={state}
            render={<button type="button" />}
            // Looks like a 24px pill; the pseudo-element keeps a 44px tap target.
            className="relative h-6 min-h-0! cursor-pointer overflow-visible underline decoration-dotted underline-offset-2 after:absolute after:inset-x-0 after:-inset-y-2.5"
          />
        }
      >
        <span>{days > 30 ? `Expires ${date}` : expiryText(days)}</span>
        <span className="sr-only">, {item.name}</span>
      </PopoverTrigger>
      <PopoverContent className="w-auto">
        <PopoverTitle>Best before</PopoverTitle>
        <time dateTime={item.bestBefore}>{date}</time>
      </PopoverContent>
    </Popover>
  );
}
