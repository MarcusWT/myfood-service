import type { ComponentProps, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSwipe } from '@/hooks/useSwipe';
import type { Urgency } from '@/lib/expiry';
import { cn } from '@/lib/utils';

export function RowList({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      className={cn(
        'divide-y overflow-hidden rounded-xl bg-card text-card-foreground shadow-card ring-1 ring-border print:shadow-none',
        className,
      )}
      {...props}
    />
  );
}

export function RowGrid({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      className={cn('grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3', className)}
      {...props}
    />
  );
}

const STRIPES: Record<Urgency, string> = {
  none: 'border-l-transparent',
  soon: 'border-l-warning-solid',
  urgent: 'border-l-danger-solid',
};

// Controls sit above the stretched row link; everything else clicks through to it.
const RAISE_CONTROLS = '[&_a]:relative [&_a]:z-10 [&_button]:relative [&_button]:z-10';

export type SwipeAction = { label: string; icon: LucideIcon; onCommit: () => void };

/** Touch shortcuts only: every action here also needs a button or menu item in the row. */
export type RowSwipe = { disabled?: boolean; right?: SwipeAction; left?: SwipeAction };

const SWIPE_SIDES = {
  right: 'justify-start bg-success text-success-foreground group-data-[swipe=right]/swipe:flex',
  left: 'justify-end bg-muted text-foreground group-data-[swipe=left]/swipe:flex',
};

function SwipeContent({
  swipe,
  className,
  children,
}: {
  swipe: RowSwipe;
  className: string;
  children: ReactNode;
}) {
  const handlers = useSwipe({
    disabled: swipe.disabled,
    left: !!swipe.left,
    right: !!swipe.right,
    onCommit: (direction) => swipe[direction]?.onCommit(),
  });
  return (
    <>
      {(['right', 'left'] as const).map((side) => {
        const action = swipe[side];
        if (!action) return null;
        const Icon = action.icon;
        return (
          <div
            key={side}
            aria-hidden="true"
            className={cn(
              'absolute inset-0 hidden items-center gap-2 px-5 text-sm group-data-armed/swipe:font-bold',
              SWIPE_SIDES[side],
            )}
          >
            <Icon className="size-5 group-data-armed/swipe:scale-125" />
            {action.label}
          </div>
        );
      })}
      <div
        data-swipe-content
        className={cn(
          className,
          'relative touch-pan-y touch-pinch-zoom bg-card transition-[transform,background-color]',
        )}
        {...handlers}
      >
        {children}
      </div>
    </>
  );
}

export type ListRowProps = Omit<ComponentProps<'li'>, 'title' | 'children'> & {
  title: ReactNode;
  meta?: ReactNode;
  leading?: ReactNode;
  /** Sits under the metadata, e.g. a freshness bar. */
  indicator?: ReactNode;
  badges?: ReactNode;
  trailing?: ReactNode;
  urgency?: Urgency;
  /** `compact` is a one-line row from `sm` up; `tile` is a card for `RowGrid`. */
  variant?: 'default' | 'compact' | 'tile';
  /** Makes the whole row a link; badges and trailing content stay clickable. */
  to?: string;
  /** Not supported together with `to` or the `tile` variant. */
  swipe?: RowSwipe;
};

export function ListRow({
  title,
  meta,
  leading,
  indicator,
  badges,
  trailing,
  urgency = 'none',
  variant = 'default',
  to,
  swipe,
  className,
  ...props
}: ListRowProps) {
  const badgeRow = badges && (
    <div
      className={cn(
        'flex flex-wrap items-center gap-1',
        variant === 'compact' && 'order-last w-full gap-2 pl-13 sm:order-none sm:w-auto sm:pl-0',
        variant === 'tile' && 'col-span-2',
        to && RAISE_CONTROLS,
      )}
    >
      {badges}
    </div>
  );
  const layout = cn(
    'flex flex-wrap items-center gap-3 p-3',
    variant === 'compact' && 'px-3 py-1.5',
    variant === 'tile' &&
      'grid grid-cols-[auto_minmax(0,1fr)] content-start items-start gap-2 rounded-xl bg-card text-card-foreground shadow-card ring-1 ring-border',
  );
  const content = (
    <>
      {leading}
      {/* Badges need the width; without them, keep short trailing content on the same line. */}
      <div
        className={cn(
          'min-w-0 flex-1',
          variant === 'compact' ? 'basis-32' : ['space-y-1', badges ? 'basis-48' : 'basis-32'],
        )}
      >
        <p className="type-row break-words">
          {to ? (
            <Link
              to={to}
              className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {title}
            </Link>
          ) : (
            title
          )}
        </p>
        {meta && <p className="type-meta">{meta}</p>}
        {indicator}
        {variant === 'default' && badgeRow}
      </div>
      {variant !== 'default' && badgeRow}
      {trailing && (
        <div
          className={cn(
            'ml-auto flex items-center gap-2',
            variant === 'tile' && 'col-span-2',
            to && RAISE_CONTROLS,
          )}
        >
          {trailing}
        </div>
      )}
    </>
  );
  return (
    <li
      className={cn(
        'border-l-4 outline-none',
        STRIPES[urgency],
        swipe
          ? // The content covers the row, so it has to draw the focus ring.
            'group/swipe relative overflow-hidden [&:focus-visible>[data-swipe-content]]:ring-3 [&:focus-visible>[data-swipe-content]]:ring-ring [&:focus-visible>[data-swipe-content]]:ring-inset'
          : [layout, 'focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset'],
        to && 'relative hover:bg-muted',
        className,
      )}
      {...props}
    >
      {swipe ? (
        <SwipeContent swipe={swipe} className={layout}>
          {content}
        </SwipeContent>
      ) : (
        content
      )}
    </li>
  );
}
