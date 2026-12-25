import { PackageMinus } from 'lucide-react';
import { ExpiryBadge } from '@/components/ExpiryBadge';
import { Badge } from '@/components/ui/badge';
import { REASONS } from './reasons';

export function ReasonBadge({ reason }: { reason: string }) {
  const text = REASONS[reason] ?? reason;
  if (reason === 'EXPIRED') return <ExpiryBadge state="expired">{text}</ExpiryBadge>;
  if (reason === 'EXPIRING_SOON') return <ExpiryBadge state="soon">{text}</ExpiryBadge>;
  return (
    <Badge variant="outline">
      {reason === 'LOW_STOCK' && <PackageMinus aria-hidden="true" />}
      {text}
    </Badge>
  );
}
