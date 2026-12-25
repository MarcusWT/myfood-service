import type { ComponentProps } from 'react';
import { AlertTriangle, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { ExpiryState } from '@/lib/expiry';

const STYLES = {
  expired: { variant: 'danger', Icon: AlertTriangle },
  today: { variant: 'danger', Icon: AlertTriangle },
  soon: { variant: 'warning', Icon: Clock },
  ok: { variant: 'outline', Icon: Clock },
} as const;

type Props = Omit<ComponentProps<typeof Badge>, 'variant'> & {
  state: Exclude<ExpiryState, 'none'>;
};

/** The only place expiry state maps to a colour. */
export function ExpiryBadge({ state, children, ...props }: Props) {
  const { variant, Icon } = STYLES[state];
  return (
    <Badge variant={variant} {...props}>
      <Icon aria-hidden="true" /> {children}
    </Badge>
  );
}
