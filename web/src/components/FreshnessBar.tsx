import { expiryState } from '@/lib/expiry';
import { freshnessFraction } from '@/lib/freshness';
import { cn } from '@/lib/utils';

const FILL = {
  expired: '',
  today: 'bg-danger-solid',
  soon: 'bg-warning-solid',
  ok: 'bg-success-solid',
};

/** Decorative: only use it next to the expiry text. */
export function FreshnessBar({ days, className }: { days: number | null; className?: string }) {
  const state = expiryState(days);
  if (days === null || state === 'none') return null;
  return (
    <span
      aria-hidden="true"
      data-state={state}
      className={cn(
        'block h-1.5 w-16 overflow-hidden rounded-full',
        'bg-track',
        // Nothing left: an empty outlined track, so it cannot be read as a full bar.
        state === 'expired' && 'ring-1 ring-danger-solid ring-inset',
        className,
      )}
    >
      <span
        className={cn('block h-full rounded-full', FILL[state])}
        style={{ width: `${freshnessFraction(days) * 100}%` }}
      />
    </span>
  );
}
