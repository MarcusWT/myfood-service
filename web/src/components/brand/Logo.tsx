import { cn } from '@/lib/utils';

/** Keep the geometry in sync with public/favicon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn('size-8', className)}
    >
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <g className="fill-primary-foreground">
        <path d="M16 11.5c-1.6-1.6-7.5-2-7.5 4.5 0 5 3.4 10 5.5 10 .8 0 1.2-.5 2-.5s1.2.5 2 .5c2.1 0 5.5-5 5.5-10 0-6.5-5.9-6.1-7.5-4.5Z" />
        <path d="M16 10c0-3.3 2.2-5.5 6-5.5 0 3.5-2.4 5.5-6 5.5Z" />
      </g>
    </svg>
  );
}

const SIZES = {
  sm: { mark: 'size-7', text: 'text-base' },
  md: { mark: 'size-9', text: 'text-xl' },
  lg: { mark: 'size-14', text: 'text-3xl' },
};

export function Logo({
  variant = 'horizontal',
  size = 'md',
  className,
}: {
  variant?: 'horizontal' | 'stacked';
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2',
        variant === 'stacked' && 'flex-col',
        className,
      )}
    >
      <LogoMark className={SIZES[size].mark} />
      <span className={cn('font-bold tracking-tight', SIZES[size].text)}>
        MY<span className="text-primary">Food</span>
      </span>
    </span>
  );
}
