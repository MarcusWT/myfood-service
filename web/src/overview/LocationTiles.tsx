import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LOCATION_ICONS } from '@/components/food-identity';
import { IconTile } from '@/components/IconTile';
import { Section } from '@/components/Section';
import { Card, CardContent } from '@/components/ui/card';
import { LOCATIONS, label, type Location } from '@/inventory/constants';
import type { useLocationCounts } from './api';
import { SectionError } from './SectionError';

export function LocationTiles({
  locations,
  value,
}: {
  locations: ReturnType<typeof useLocationCounts>;
  value: (count: number | undefined, failed: boolean) => ReactNode;
}) {
  const count = (l: Location) => value(locations.counts[l], locations.errors[l]);
  return (
    <Section title="By location">
      {locations.isError && (
        <SectionError what="location counts" onRetry={() => void locations.refetch()} />
      )}
      <ul className="grid grid-cols-3 gap-2 sm:gap-4">
        {LOCATIONS.map((l) => (
          <li key={l}>
            <Link to={`/inventory?location=${l}`} className="block rounded-xl">
              <Card interactive size="sm">
                <CardContent className="flex flex-col items-center gap-1">
                  <IconTile icon={LOCATION_ICONS[l]} />
                  <span className="type-meta">{label(l)}</span>{' '}
                  <span className="text-xl font-semibold tabular-nums">{count(l)}</span>
                </CardContent>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
