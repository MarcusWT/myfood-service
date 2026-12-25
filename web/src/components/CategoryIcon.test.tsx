import { render, screen } from '@testing-library/react';
import { CATEGORIES } from '@/inventory/constants';
import { expectNoA11yViolations } from '@/test/axe';
import { CategoryIcon } from './CategoryIcon';
import { CATEGORY_IDENTITY, categoryIdentity } from './food-identity';

describe('category identity', () => {
  it('gives every category its own icon and tint', () => {
    const all = CATEGORIES.map((c) => CATEGORY_IDENTITY[c]);
    expect(new Set(all.map((i) => i.Icon)).size).toBe(CATEGORIES.length);
    expect(new Set(all.map((i) => i.tint)).size).toBe(CATEGORIES.length);
  });

  it('falls back to Other', () => {
    expect(categoryIdentity('NOPE')).toBe(CATEGORY_IDENTITY.OTHER);
    expect(categoryIdentity('toString')).toBe(CATEGORY_IDENTITY.OTHER);
  });

  it('replaces the neutral tone with the tint', () => {
    const { container } = render(<CategoryIcon category="DAIRY" />);
    expect(container.firstElementChild).toHaveClass('bg-sky-100', 'text-sky-800');
    expect(container.firstElementChild).not.toHaveClass('bg-muted');
    expect(screen.queryByText('Dairy')).toBeNull();
  });

  it('names the category for screen readers when labelled', async () => {
    const { container } = render(<CategoryIcon category="DAIRY" labelled />);
    expect(screen.getByText('Dairy')).toHaveClass('sr-only');
    expect(screen.getByText('Dairy').closest('[aria-hidden]')).toBeNull();
    await expectNoA11yViolations(container);
  });
});
