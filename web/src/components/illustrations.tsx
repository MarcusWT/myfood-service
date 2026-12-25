import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ArtProps = { className?: string };

function Art({ className, children }: ArtProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 120 90"
      aria-hidden="true"
      focusable="false"
      className={cn('h-24 w-32', className)}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="60" cy="48" rx="54" ry="38" className="fill-primary/15" />
      {children}
    </svg>
  );
}

export function EmptyShelfArt(props: ArtProps) {
  return (
    <Art {...props}>
      <rect x="30" y="12" width="60" height="68" rx="6" className="fill-card stroke-primary" />
      <path d="M30 34h60M30 56h60M42 80v4M78 80v4" className="fill-muted stroke-primary" />
      <rect x="40" y="44" width="10" height="12" rx="2" className="fill-muted stroke-primary" />
    </Art>
  );
}

export function NoResultsArt(props: ArtProps) {
  return (
    <Art {...props}>
      <circle cx="54" cy="40" r="24" className="fill-card stroke-primary" />
      <path d="m72 58 18 18" className="stroke-primary" />
      <path d="M46 40h16" className="stroke-primary" />
    </Art>
  );
}

export function AllFreshArt(props: ArtProps) {
  return (
    <Art {...props}>
      <path
        d="M60 30c-6-8-30-8-30 16 0 18 14 34 22 34 3 0 4-2 8-2s5 2 8 2c8 0 22-16 22-34 0-24-24-24-30-16Z"
        className="fill-card stroke-primary"
      />
      <path d="M60 28c0-12 8-20 22-20 0 12-8 20-22 20Z" className="fill-muted stroke-primary" />
      <path d="m48 52 9 9 17-18" className="fill-card stroke-primary" />
    </Art>
  );
}

export function StockedBasketArt(props: ArtProps) {
  return (
    <Art {...props}>
      <circle cx="46" cy="38" r="13" className="fill-muted stroke-primary" />
      <rect x="62" y="18" width="16" height="30" rx="5" className="fill-card stroke-primary" />
      <path d="M26 42h68l-8 36H34Z" className="fill-card stroke-primary" />
      <path d="M46 52v16M60 52v16M74 52v16" className="stroke-primary" />
    </Art>
  );
}

export function CookingPotArt(props: ArtProps) {
  return (
    <Art {...props}>
      <path d="M34 42h52v28a8 8 0 0 1-8 8H42a8 8 0 0 1-8-8Z" className="fill-card stroke-primary" />
      <path d="M28 42h64M22 52h12M86 52h12" className="stroke-primary" />
      <path d="M50 32c-5-6 5-9 0-16M68 32c-5-6 5-9 0-16" className="fill-muted stroke-primary" />
    </Art>
  );
}
