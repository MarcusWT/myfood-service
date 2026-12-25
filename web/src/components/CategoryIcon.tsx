import { categoryIdentity } from '@/components/food-identity';
import { IconTile } from '@/components/IconTile';
import { label } from '@/inventory/constants';

export function CategoryIcon({
  category,
  labelled = false,
  className,
}: {
  category: string;
  /** Announce the category where no visible text names it. */
  labelled?: boolean;
  className?: string;
}) {
  const { Icon, tint } = categoryIdentity(category);
  return (
    <>
      <IconTile icon={Icon} className={className ? `${tint} ${className}` : tint} />
      {labelled && <span className="sr-only">{label(category)}</span>}
    </>
  );
}
