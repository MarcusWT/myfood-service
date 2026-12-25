import { fireEvent, render, screen } from '@testing-library/react';
import { swipeThreshold, useSwipe, type SwipeDirection } from './useSwipe';

function Row({
  disabled,
  onCommit,
}: {
  disabled?: boolean;
  onCommit: (direction: SwipeDirection) => void;
}) {
  const handlers = useSwipe({ disabled, left: true, right: true, onCommit });
  return (
    <div data-testid="item">
      <div data-testid="row" {...handlers}>
        <button>Use</button>
      </div>
    </div>
  );
}

function swipe(
  target: Element,
  dx: number,
  { dy = 0, pointerType = 'touch', end = 'up', x = 200 } = {},
) {
  const base = { pointerId: 1, pointerType, isPrimary: true };
  fireEvent.pointerDown(target, { ...base, clientX: x, clientY: 100 });
  fireEvent.pointerMove(target, { ...base, clientX: x + dx / 2, clientY: 100 + dy / 2 });
  fireEvent.pointerMove(target, { ...base, clientX: x + dx, clientY: 100 + dy });
  const finish = end === 'up' ? fireEvent.pointerUp : fireEvent.pointerCancel;
  finish(target, { ...base, clientX: x + dx, clientY: 100 + dy });
}

it('needs at least 96px, or 35% of a wide row', () => {
  expect(swipeThreshold(200)).toBe(96);
  expect(swipeThreshold(400)).toBe(140);
});

it('commits past the threshold in either direction', () => {
  const onCommit = vi.fn();
  render(<Row onCommit={onCommit} />);
  const row = screen.getByTestId('row');
  swipe(row, 120);
  swipe(row, -120);
  expect(onCommit.mock.calls).toEqual([['right'], ['left']]);
  expect(row.style.transform).toBe('');
  expect(screen.getByTestId('item').dataset.swipe).toBeUndefined();
});

it.each([
  ['a short drag', 60, {}],
  ['a mostly vertical drag', 120, { dy: 100 }],
  ['a mouse drag', 120, { pointerType: 'mouse' }],
  ['a cancelled pointer', 120, { end: 'cancel' }],
  ['a drag from the screen edge', 120, { x: 10 }],
])('ignores %s', (_, dx, options) => {
  const onCommit = vi.fn();
  render(<Row onCommit={onCommit} />);
  swipe(screen.getByTestId('row'), dx, options);
  expect(onCommit).not.toHaveBeenCalled();
});

it('ignores drags when disabled or starting on a control', () => {
  const onCommit = vi.fn();
  const { rerender } = render(<Row onCommit={onCommit} />);
  swipe(screen.getByRole('button'), 120);
  rerender(<Row disabled onCommit={onCommit} />);
  swipe(screen.getByTestId('row'), 120);
  expect(onCommit).not.toHaveBeenCalled();
});
