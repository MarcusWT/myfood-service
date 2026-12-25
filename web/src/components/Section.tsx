import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Section({
  title,
  action,
  children,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="type-section">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
