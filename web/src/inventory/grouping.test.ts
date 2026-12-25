import { daysFromToday, makeItem } from '@/test/fixtures';
import { groupItems } from './grouping';

const at = (id: string, days: number) => makeItem({ id, bestBefore: daysFromToday(days) });
const shape = (groups: ReturnType<typeof groupItems>) =>
  groups.map((g) => [g.title, g.items.map((i) => i.id)]);

describe('groupItems', () => {
  it('returns one untitled group when not grouping', () => {
    const items = [at('a', 1)];
    expect(groupItems(items, 'none')).toEqual([{ key: 'all', title: null, items }]);
  });

  it('buckets by expiry, keeping order and omitting empty groups', () => {
    const items = [
      at('past', -1),
      at('now', 0),
      at('d1', 1),
      at('d3', 3),
      at('d4', 4),
      at('d7', 7),
      at('d8', 8),
      makeItem({ id: 'x', bestBefore: null as unknown as string }),
    ];
    expect(shape(groupItems(items, 'expiry'))).toEqual([
      ['Expired', ['past']],
      ['Today', ['now']],
      ['Next 3 days', ['d1', 'd3']],
      ['In 4–7 days', ['d4', 'd7']],
      ['Later', ['d8']],
      ['No best-before date', ['x']],
    ]);
    expect(shape(groupItems([at('now', 0)], 'expiry'))).toEqual([['Today', ['now']]]);
  });

  it('groups by location in a fixed order', () => {
    const items = [
      makeItem({ id: 'p', location: 'PANTRY' }),
      makeItem({ id: 'f1', location: 'FRIDGE' }),
      makeItem({ id: 'f2', location: 'FRIDGE' }),
    ];
    expect(shape(groupItems(items, 'location'))).toEqual([
      ['Fridge', ['f1', 'f2']],
      ['Pantry', ['p']],
    ]);
  });
});
