import { useRef, type MouseEvent, type PointerEvent } from 'react';

export type SwipeDirection = 'left' | 'right';

const LOCK_DISTANCE = 10;
// Left to the browser and OS for the back gesture.
const EDGE = 24;
const CONTROLS = 'a, button, input, select, textarea, [role="button"]';

export function swipeThreshold(width: number): number {
  return Math.max(96, width * 0.35);
}

interface Gesture {
  id: number;
  x: number;
  y: number;
  dx: number;
  locked: boolean;
}

/**
 * Horizontal swipe on touch and pen. The element needs `touch-action: pan-y` so the browser keeps
 * vertical scrolling. Its parent gets `data-swipe` and `data-armed` while dragging, for styling.
 */
export function useSwipe({
  disabled = false,
  left,
  right,
  onCommit,
}: {
  disabled?: boolean;
  left: boolean;
  right: boolean;
  onCommit: (direction: SwipeDirection) => void;
}) {
  const gesture = useRef<Gesture | null>(null);
  const dragged = useRef(false);

  function reset(el: HTMLElement) {
    gesture.current = null;
    el.style.transform = '';
    el.style.transition = '';
    delete el.parentElement?.dataset.swipe;
    delete el.parentElement?.dataset.armed;
  }

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      dragged.current = false;
      const target = e.target as Element;
      if (
        disabled ||
        e.pointerType === 'mouse' ||
        !e.isPrimary ||
        // Events from portalled menus bubble here through React.
        !e.currentTarget.contains(target) ||
        target.closest(CONTROLS) ||
        e.clientX < EDGE ||
        e.clientX > window.innerWidth - EDGE
      )
        return;
      gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, locked: false };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const g = gesture.current;
      if (!g || g.id !== e.pointerId) return;
      const el = e.currentTarget;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (!g.locked) {
        if (Math.hypot(dx, dy) < LOCK_DISTANCE) return;
        if (Math.abs(dx) <= Math.abs(dy) * 1.5) {
          gesture.current = null;
          return;
        }
        g.locked = true;
        dragged.current = true;
        el.setPointerCapture(e.pointerId);
        el.style.transition = 'none';
      }
      g.dx = (dx > 0 ? right : left) ? dx : 0;
      el.style.transform = `translateX(${g.dx}px)`;
      const item = el.parentElement;
      if (!item) return;
      if (g.dx) item.dataset.swipe = g.dx > 0 ? 'right' : 'left';
      else delete item.dataset.swipe;
      if (Math.abs(g.dx) >= swipeThreshold(el.offsetWidth)) item.dataset.armed = 'true';
      else delete item.dataset.armed;
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const g = gesture.current;
      if (!g || g.id !== e.pointerId) return;
      const commit =
        g.locked && !disabled && Math.abs(g.dx) >= swipeThreshold(e.currentTarget.offsetWidth);
      reset(e.currentTarget);
      if (commit) onCommit(g.dx > 0 ? 'right' : 'left');
    },
    onPointerCancel(e: PointerEvent<HTMLElement>) {
      if (gesture.current?.id === e.pointerId) reset(e.currentTarget);
    },
    onClickCapture(e: MouseEvent) {
      if (!dragged.current) return;
      dragged.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
