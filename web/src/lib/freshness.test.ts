import { freshnessFraction } from './freshness';

describe('freshnessFraction', () => {
  it.each([
    [-3, 0],
    [-1, 0],
    [0, 1 / 15],
    [3, 4 / 15],
    [13, 14 / 15],
    [14, 1],
    [365, 1],
  ])('%i days', (days, fraction) => {
    expect(freshnessFraction(days)).toBeCloseTo(fraction);
  });
});
