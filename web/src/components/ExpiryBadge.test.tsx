import { render, screen } from '@testing-library/react';
import { expectNoA11yViolations } from '@/test/axe';
import { ExpiryBadge } from './ExpiryBadge';

describe('ExpiryBadge', () => {
  it.each([
    ['expired', 'bg-danger'],
    ['today', 'bg-danger'],
    ['soon', 'bg-warning'],
    ['ok', 'border-border'],
  ] as const)('renders %s with text, a hidden icon and its colour', async (state, cls) => {
    const { container } = render(
      <ExpiryBadge state={state} title="t">
        Phrase
      </ExpiryBadge>,
    );
    const badge = screen.getByText('Phrase');
    expect(badge).toHaveClass(cls);
    expect(badge).toHaveAttribute('title', 't');
    expect(badge.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await expectNoA11yViolations(container);
  });
});
