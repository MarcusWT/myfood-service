import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expectNoA11yViolations } from '@/test/axe';
import { ListRow, RowGrid, RowList } from './RowList';

describe('ListRow', () => {
  it('marks urgency and passes list item props through', () => {
    render(
      <RowList>
        <ListRow title="Soon" urgency="soon" data-item-id="1" />
        <ListRow title="Late" urgency="urgent" />
      </RowList>,
    );
    const [soon, late] = screen.getAllByRole('listitem');
    expect(soon).toHaveClass('border-l-warning-solid');
    expect(soon).toHaveAttribute('data-item-id', '1');
    expect(late).toHaveClass('border-l-danger-solid');
  });

  it.each(['compact', 'tile'] as const)('keeps urgency and controls when %s', async (variant) => {
    const { container } = render(
      <RowGrid>
        <ListRow
          variant={variant}
          title="Milk"
          urgency="urgent"
          data-item-id="1"
          badges={<span>Soon</span>}
          trailing={<button>Use</button>}
        />
      </RowGrid>,
    );
    expect(screen.getByRole('listitem')).toHaveClass('border-l-danger-solid');
    expect(screen.getByRole('listitem')).toHaveAttribute('data-item-id', '1');
    expect(screen.getByText('Soon')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('links the title and keeps trailing controls separate', async () => {
    const { container } = render(
      <MemoryRouter>
        <RowList>
          <ListRow title="Milk" meta="1 L" to="/x" trailing={<button>Use</button>} />
        </RowList>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Milk' })).toHaveAttribute('href', '/x');
    expect(screen.getByRole('button', { name: 'Use' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });
});
