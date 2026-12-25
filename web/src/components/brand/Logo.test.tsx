import { render } from '@testing-library/react';
import { Logo } from './Logo';

describe('Logo', () => {
  it('reads as the product name with a decorative mark', () => {
    const { container } = render(<Logo />);
    expect(container).toHaveTextContent(/^MYFood$/);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
