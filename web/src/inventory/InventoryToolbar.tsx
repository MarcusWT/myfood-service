import { useId, useState } from 'react';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { LOCATION_ICONS } from '@/components/food-identity';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { CATEGORIES, LOCATIONS, label } from './constants';
import type { GroupBy } from './grouping';
import type { useInventoryFilters } from './useInventoryFilters';
import type { InventoryView } from './useViewPreferences';

const VIEWS = [
  { value: 'list', label: 'List view', Icon: List },
  { value: 'grid', label: 'Grid view', Icon: LayoutGrid },
] as const;

interface Props {
  filters: ReturnType<typeof useInventoryFilters>;
  view: InventoryView;
  onViewChange: (view: InventoryView) => void;
  group: GroupBy;
  onGroupChange: (group: GroupBy) => void;
}

function FilterControls({
  filters: f,
  view,
  onViewChange,
  group,
  onGroupChange,
  stacked = false,
}: Props & { stacked?: boolean }) {
  const id = useId();
  const labelClass = stacked ? undefined : 'sr-only';
  const field = stacked ? 'space-y-1' : undefined;
  return (
    <>
      <div role="group" aria-label="Location" className="flex flex-wrap gap-2">
        {LOCATIONS.map((l) => {
          const Icon = LOCATION_ICONS[l];
          const pressed = f.filters.location === l;
          return (
            <Button
              key={l}
              variant={pressed ? 'default' : 'outline'}
              aria-pressed={pressed}
              className="rounded-full"
              onClick={() => f.setLocation(pressed ? '' : l)}
            >
              <Icon aria-hidden="true" />
              {label(l)}
            </Button>
          );
        })}
      </div>
      <div className={field}>
        <Label htmlFor={`${id}-category`} className={labelClass}>
          Category
        </Label>
        <NativeSelect
          id={`${id}-category`}
          className="rounded-full"
          value={f.filters.category}
          onChange={(e) => f.setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {label(c)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className={field}>
        <Label htmlFor={`${id}-group`} className={labelClass}>
          Group by
        </Label>
        <NativeSelect
          id={`${id}-group`}
          className="rounded-full"
          value={group}
          onChange={(e) => onGroupChange(e.target.value as GroupBy)}
        >
          <option value="none">No grouping</option>
          <option value="expiry">Group by expiry</option>
          <option value="location">Group by location</option>
        </NativeSelect>
      </div>
      <div role="group" aria-label="View" className={cn('flex gap-1', !stacked && 'ml-auto')}>
        {VIEWS.map(({ value, label: name, Icon }) => (
          <Button
            key={value}
            size="icon"
            variant={view === value ? 'default' : 'outline'}
            aria-label={name}
            aria-pressed={view === value}
            onClick={() => onViewChange(value)}
          >
            <Icon aria-hidden="true" />
          </Button>
        ))}
      </div>
    </>
  );
}

export function InventoryToolbar({ total, ...props }: Props & { total: number | undefined }) {
  const f = props.filters;
  const [open, setOpen] = useState(false);
  const count = [f.filters.location, f.filters.category].filter(Boolean).length;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-40 flex-1 md:max-w-56">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Search"
            placeholder="Search items"
            className="bg-card pl-8"
            value={f.search}
            onChange={(e) => f.setSearch(e.target.value)}
          />
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="outline" className="md:hidden" />}>
            <SlidersHorizontal aria-hidden="true" />
            {count > 0 ? `Filters (${count})` : 'Filters'}
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="max-h-[85dvh] overflow-y-auto rounded-t-xl pb-[env(safe-area-inset-bottom)]"
          >
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col items-start gap-3 px-4 [&>div]:max-w-full">
              <FilterControls {...props} stacked />
            </div>
            <div className="flex flex-wrap justify-end gap-2 p-4">
              {f.hasActiveFilters && (
                <Button variant="ghost" onClick={f.clear}>
                  Clear filters
                </Button>
              )}
              <SheetClose render={<Button />}>
                {total === undefined
                  ? 'Show items'
                  : `Show ${total} ${total === 1 ? 'item' : 'items'}`}
              </SheetClose>
            </div>
          </SheetContent>
        </Sheet>
        <div className="hidden flex-1 flex-wrap items-center gap-2 md:flex">
          <FilterControls {...props} />
        </div>
        {f.hasActiveFilters && (
          <Button variant="ghost" onClick={f.clear}>
            Clear filters
          </Button>
        )}
      </div>
      {f.chips.length > 0 && (
        <div className="flex flex-wrap gap-2 md:hidden">
          {f.chips.map((c) => (
            <Button
              key={c.key}
              size="sm"
              variant="outline"
              className="rounded-full"
              aria-label={`Remove filter: ${c.label}`}
              onClick={c.remove}
            >
              {c.label} <X aria-hidden />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
