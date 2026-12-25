import { formatQuantity } from './quantity';

describe('formatQuantity', () => {
  it.each([
    [500, 'GRAMS', '500 g'],
    [2, 'KILOGRAMS', '2 kg'],
    [250, 'MILLILITRES', '250 ml'],
    [1, 'LITRES', '1 L'],
    [1, 'SLICES', '1 slice'],
    [2, 'SLICES', '2 slices'],
    [1, 'PORTIONS', '1 portion'],
    [1.5, 'PORTIONS', '1.5 portions'],
    [1, 'UNITS', '1 unit'],
    [0, 'UNITS', '0 units'],
    [0.5, 'SLICES', '0.5 slices'],
  ])('formats %s %s', (q, unit, expected) => {
    expect(formatQuantity(q, unit)).toBe(expected);
  });

  it('tidies numbers', () => {
    expect(formatQuantity(0.1 + 0.2, 'LITRES')).toBe('0.3 L');
    expect(formatQuantity(0.9999999, 'SLICES')).toBe('1 slice');
    expect(formatQuantity(1500, 'GRAMS')).toBe('1,500 g');
  });

  it('handles missing and unknown units', () => {
    expect(formatQuantity(3)).toBe('3');
    expect(formatQuantity(3, 'CRATES')).toBe('3 crates');
  });

  it.each([
    [1, 'Eggs', '1 egg'],
    [6, 'Free range eggs (large)', '6 eggs'],
    [2, 'Tomato', '2 tomatoes'],
    [2, 'Egg noodles', '2 units'],
    [1, 'Apple juice', '1 unit'],
    [2, 'Milk', '2 units'],
    [2, '', '2 units'],
  ])('names %s of "%s"', (q, name, expected) => {
    expect(formatQuantity(q, 'UNITS', name)).toBe(expected);
  });
});
