import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse, delay } from 'msw';
import { expectNoA11yViolations } from '@/test/axe';
import { API, daysFromToday, makeItem } from '@/test/fixtures';
import { renderApp } from '@/test/render';
import { server } from '@/test/server';

beforeEach(() => {
  sessionStorage.setItem('myfood.token', 't');
  server.use(http.get(`${API}/auth/me`, () => HttpResponse.json({ id: 'u1', email: 'a@b.com' })));
});

const stats = (consumed: number, discarded: number, wasteRate?: number) => ({
  from: '2026-01-01T00:00:00.000Z',
  to: '2026-04-01T00:00:00.000Z',
  totals: {
    consumed,
    discarded,
    total: consumed + discarded,
    wasteRate: wasteRate ?? (discarded ? discarded / (consumed + discarded) : 0),
  },
  byCategory: [
    { category: 'DAIRY', consumed, discarded: 0 },
    { category: 'MEAT', consumed: 0, discarded },
  ],
  byMonth: [],
});

const alert = (name: string, days: number) => ({
  item: makeItem({ id: name, name, bestBefore: daysFromToday(days) }),
  daysUntilExpiry: days,
  status: 'CRITICAL',
});

function setup({ alerts = [alert('Milk', 1)], stock = 1, waste = stats(0, 0) } = {}) {
  const state = { alerts, waste, disposed: [] as string[] };
  server.use(
    http.get(`${API}/food-items`, () =>
      HttpResponse.json({ data: [], total: stock, page: 1, limit: 1 }),
    ),
    http.get(`${API}/alerts/expiry`, () => HttpResponse.json(state.alerts)),
    http.get(`${API}/shopping/summary`, () =>
      HttpResponse.json({ generatedAt: null, totalItems: 0, byCategory: {} }),
    ),
    http.get(`${API}/stats/waste`, () => HttpResponse.json(state.waste)),
    http.post(`${API}/food-items/:id/dispose`, async ({ params, request }) => {
      const { outcome } = (await request.json()) as { outcome: string };
      state.disposed.push(`${String(params.id)}:${outcome}`);
      state.alerts = state.alerts.filter((a) => a.item.id !== params.id);
      state.waste = stats(1, 0);
      return HttpResponse.json(makeItem());
    }),
    http.post(`${API}/food-items/:id/restore`, () => {
      state.alerts = alerts;
      return HttpResponse.json(makeItem());
    }),
  );
  return state;
}

const row = (name: string) => screen.getByRole('link', { name }).closest('li')!;

describe('eat soon', () => {
  it.each(['Consumed', 'Discarded'])('marks an item %s, then undoes it', async (verb) => {
    const state = setup({ alerts: [alert('Milk', 1), alert('Ham', 2)] });
    renderApp('/');
    await userEvent.click(await screen.findByRole('button', { name: `${verb} Milk` }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Milk' })).toBeNull());
    expect(state.disposed).toEqual([`Milk:${verb.toUpperCase()}`]);
    await waitFor(() => expect(row('Ham')).toHaveFocus());
    expect(await screen.findByText(/you used all 1 item /)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: /Undo ?marking Milk/ }));
    await waitFor(() => expect(row('Milk')).toHaveFocus());
  });

  it('marks the row as leaving and ignores a second tap while pending', async () => {
    setup();
    let calls = 0;
    let finish = () => {};
    const held = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.post(`${API}/food-items/:id/dispose`, async () => {
        calls++;
        await held;
        return HttpResponse.json(makeItem());
      }),
    );
    renderApp('/');
    const button = await screen.findByRole('button', { name: 'Consumed Milk' });
    await userEvent.click(button);
    expect(row('Milk')).toHaveAttribute('data-leaving', 'true');
    await userEvent.click(button);
    finish();
    await waitFor(() => expect(row('Milk')).not.toHaveAttribute('data-leaving'));
    expect(calls).toBe(1);
  });

  it('shows five rows and links to the rest', async () => {
    setup({ alerts: Array.from({ length: 7 }, (_, i) => alert(`Item ${i}`, 1)) });
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'View all 7' })).toHaveAttribute(
      'href',
      '/alerts',
    );
    expect(screen.getAllByRole('button', { name: /^Consumed / })).toHaveLength(5);
    expect(screen.getByText(/7 items to eat soon/)).toBeInTheDocument();
  });

  it('offers recipes only for items that have not expired', async () => {
    setup({ alerts: [alert('Old', -1), alert('Fish & chips', 0)] });
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Recipe for Fish & chips' })).toHaveAttribute(
      'href',
      '/recipes?item=Fish%20%26%20chips',
    );
    expect(screen.queryByRole('link', { name: 'Recipe for Old' })).toBeNull();
  });

  it('shows a loading status', async () => {
    setup();
    server.use(
      http.get(`${API}/alerts/expiry`, async () => {
        await delay(50);
        return HttpResponse.json([]);
      }),
    );
    renderApp('/');
    expect(await screen.findByText('Loading items to eat soon…')).toBeInTheDocument();
    expect(await screen.findByText('Nothing expiring soon')).toBeInTheDocument();
  });
});

describe('waste insight', () => {
  it.each([
    [stats(0, 0), 'Mark items Consumed or Discarded to see how much you waste.'],
    [stats(3, 0), 'Nothing wasted: you used all 3 items in the last 90 days.'],
    [stats(12, 3), 'You discarded 3 of 15 items (20%) in the last 90 days.'],
    [stats(999, 1), 'You discarded 1 of 1000 items (<1%) in the last 90 days.'],
  ])('describes %#', async (waste, text) => {
    setup({ waste });
    renderApp('/');
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('names the most discarded category', async () => {
    setup({ waste: stats(1, 2) });
    renderApp('/');
    expect(await screen.findByText('Most often: Meat')).toBeInTheDocument();
  });

  it('can be retried after an error', async () => {
    setup();
    let fail = true;
    server.use(
      http.get(`${API}/stats/waste`, () =>
        fail ? HttpResponse.json({ error: 'x' }, { status: 500 }) : HttpResponse.json(stats(2, 0)),
      ),
    );
    renderApp('/');
    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent('Could not load waste stats.');
    fail = false;
    await userEvent.click(within(error.parentElement!).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Nothing wasted/)).toBeInTheDocument();
  });
});

describe('first run', () => {
  it('shows onboarding for an empty account and opens the add dialog', async () => {
    setup({ alerts: [], stock: 0 });
    const { container } = renderApp('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Add your first item' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('Eat soon')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await expectNoA11yViolations(container);
  });

  it('is not shown when there is history', async () => {
    setup({ alerts: [], stock: 0, waste: stats(2, 0) });
    renderApp('/');
    expect(await screen.findByText(/Nothing wasted/)).toBeInTheDocument();
    expect(screen.queryByText('Welcome to MYFood')).toBeNull();
  });

  it('is not shown when the history cannot be loaded', async () => {
    setup({ alerts: [], stock: 0 });
    server.use(
      http.get(`${API}/stats/waste`, () => HttpResponse.json({ error: 'x' }, { status: 500 })),
    );
    renderApp('/');
    expect(await screen.findByText('Could not load waste stats.')).toBeInTheDocument();
    expect(screen.queryByText('Welcome to MYFood')).toBeNull();
  });
});

describe('greeting', () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    [8, 'Good morning'],
    [13, 'Good afternoon'],
    [20, 'Good evening'],
  ])('at %i:00 says %s', async (hour, text) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 10, hour));
    setup();
    const { container } = renderApp('/');
    expect(await screen.findByText(`${text}. 1 item to eat soon.`)).toBeInTheDocument();
    await screen.findByRole('link', { name: 'Milk' });
    await expectNoA11yViolations(container);
  });
});
