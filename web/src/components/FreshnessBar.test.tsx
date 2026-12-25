import { render } from '@testing-library/react';
import { FreshnessBar } from './FreshnessBar';

const bar = (days: number | null) =>
  render(<FreshnessBar days={days} />).container.firstElementChild;

describe('FreshnessBar', () => {
  it('renders nothing without a date', () => {
    expect(bar(null)).toBeNull();
    expect(bar(Number.NaN)).toBeNull();
  });

  it.each([
    [-1, 'expired', '0%'],
    [0, 'today', `${100 / 15}%`],
    [2, 'soon', '20%'],
    [20, 'ok', '100%'],
  ])('%i days is %s', (days, state, width) => {
    const el = bar(days)!;
    expect(el).toHaveAttribute('data-state', state);
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect((el.firstElementChild as HTMLElement).style.width).toBe(width);
  });
});
