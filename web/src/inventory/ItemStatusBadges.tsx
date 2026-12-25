import { PackageMinus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { FoodItem } from './constants';
import { ItemExpiry } from './ItemExpiry';

export function ItemStatusBadges({ item }: { item: FoodItem }) {
  const low = item.minimumQuantity !== undefined && item.quantity < item.minimumQuantity;
  return (
    <>
      <ItemExpiry item={item} />
      {low && (
        <Badge variant="outline">
          <PackageMinus aria-hidden /> Low stock
        </Badge>
      )}
    </>
  );
}
