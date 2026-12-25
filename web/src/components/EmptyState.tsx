import type { ComponentType, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { IconTile } from '@/components/IconTile';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface EmptyStateAction {
  label: string;
  onClick?: () => void;
  to?: string;
  variant?: 'default' | 'outline';
}

type Props = {
  title: string;
  description?: ReactNode;
  action?: EmptyStateAction;
  className?: string;
} & ({ icon: LucideIcon } | { illustration: ComponentType<{ className?: string }> });

export function EmptyState({ title, description, action, className, ...art }: Props) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card p-8 text-center',
        className,
      )}
    >
      {'illustration' in art ? <art.illustration /> : <IconTile icon={art.icon} shape="circle" />}
      <p className="type-row">{title}</p>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      {action &&
        (action.to ? (
          <Link to={action.to} className={buttonVariants({ variant: action.variant ?? 'default' })}>
            {action.label}
          </Link>
        ) : (
          <Button variant={action.variant ?? 'default'} onClick={action.onClick}>
            {action.label}
          </Button>
        ))}
    </div>
  );
}
