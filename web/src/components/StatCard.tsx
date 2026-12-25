import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { IconTile, type Tone } from '@/components/IconTile';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  /** Shown instead of `label` on narrow screens, and stacks the card. Should be part of `label`. */
  shortLabel?: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  to?: string;
  hint?: string;
  className?: string;
}

export function StatCard({
  label,
  shortLabel,
  value,
  icon,
  tone = 'neutral',
  to,
  hint,
  className,
}: StatCardProps) {
  const body = (
    <CardContent
      className={cn(
        'flex items-center gap-3',
        shortLabel &&
          'flex-col items-start gap-2 px-3 sm:flex-row sm:items-center sm:gap-3 sm:px-4',
      )}
    >
      <IconTile icon={icon} tone={tone} />
      <span className="min-w-0">
        <span className="type-meta block">
          {shortLabel ? (
            <>
              <span aria-hidden="true" className="sm:hidden">
                {shortLabel}
              </span>
              <span className="sr-only sm:not-sr-only">{label}</span>
            </>
          ) : (
            label
          )}
        </span>{' '}
        <span className="type-stat block">{value}</span>
        {hint && <span className="type-meta block">{hint}</span>}
      </span>
    </CardContent>
  );
  if (to) {
    return (
      <Link
        to={to}
        className="block h-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card interactive className={cn('h-full', className)}>
          {body}
        </Card>
      </Link>
    );
  }
  return <Card className={className}>{body}</Card>;
}
