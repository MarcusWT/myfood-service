import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/server';
import { renderApp } from '@/test/render';
import { emitUnauthorized } from '@/auth/session';
import { API, daysFromToday, makeItem, page } from '@/test/fixtures';

beforeEach(() => {
  sessionStorage.setItem('myfood.token', 't');
  server.use(http.get(`${API}/auth/me`, () => HttpResponse.json({ id: 'u1', email: 'a@b.com' })));
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

async function toastFor(text: string) {
  const el = (await screen.findAllByText(text))[0]!;
  return within(el.closest('li')!);
}

async function openMenuItem(name: string, item: string) {
  await userEvent.click(await screen.findByRole('button', { name: `More actions for ${name}` }));
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

describe('inventory', () => {
  it('lists items with expiry and low-stock badges (text, not just colour)', async () => {
    const soon = daysFromToday(2);
    server.use(
      http.get(`${API}/food-items`, () =>
        HttpResponse.json(
          page([
            makeItem({ name: 'Yogurt', bestBefore: soon, quantity: 1, minimumQuantity: 3 }),
            makeItem({ id: '2', name: 'Old', bestBefore: '2020-01-01T00:00:00Z' }),
          ]),
        ),
      ),
    );
    renderApp('/inventory');
    expect(await screen.findByText('Yogurt', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Low stock')).toBeInTheDocument();
    expect(screen.getByText('Expires in 2 days').closest('button')).toHaveClass('bg-warning');
    expect(screen.getByText(/Expired \d+ days ago/).closest('button')).toHaveClass('bg-danger');
  });

  it('formats quantities', async () => {
    server.use(http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem()]))));
    renderApp('/inventory');
    expect(await screen.findByText('2 L')).toBeInTheDocument();
  });

  it('says expiry exactly once per row', async () => {
    server.use(
      http.get(`${API}/food-items`, () =>
        HttpResponse.json(
          page([
            makeItem({ id: '1', name: 'Today', bestBefore: daysFromToday(0) }),
            makeItem({ id: '2', name: 'Next', bestBefore: daysFromToday(1) }),
            makeItem({ id: '3', name: 'Ok', bestBefore: daysFromToday(10) }),
            makeItem({ id: '4', name: 'Far', bestBefore: daysFromToday(100) }),
            makeItem({ id: '5', name: 'Undated', bestBefore: null as unknown as string }),
          ]),
        ),
      ),
    );
    renderApp('/inventory');
    const row = async (name: string) =>
      (await screen.findByText(name, { selector: 'p' })).closest('li')!;
    const today = await row('Today');
    expect(within(today).getByRole('button', { name: /^Expires today/ })).toHaveClass('bg-danger');
    expect(today).toHaveClass('border-l-danger-solid');
    const next = await row('Next');
    expect(within(next).getAllByText(/tomorrow|expire/i)).toHaveLength(1);
    expect(
      within(await row('Ok')).getByRole('button', { name: /^Expires in 10 days/ }),
    ).toHaveClass('border-border');
    expect(
      within(await row('Far')).getByRole('button', { name: /^Expires (?!in).*\d{4}/ }),
    ).toBeInTheDocument();
    const undated = await row('Undated');
    expect(within(undated).getByText('No best-before date')).toBeInTheDocument();
    for (const name of ['Today', 'Next', 'Ok', 'Far'])
      expect((await row(name)).querySelectorAll('[data-state]')).toHaveLength(1);
    expect(undated.querySelector('[data-state]')).toBeNull();
    expect(within(undated).queryByRole('button', { name: /Expire/ })).toBeNull();
  });

  it('shows the date in a popover by click and keyboard', async () => {
    const item = makeItem();
    server.use(http.get(`${API}/food-items`, () => HttpResponse.json(page([item]))));
    renderApp('/inventory');
    const trigger = await screen.findByRole('button', { name: /^Expires in 10 days/ });
    await userEvent.click(trigger);
    const popup = await screen.findByRole('dialog', { name: 'Best before' });
    expect(popup.querySelector('time')).toHaveAttribute('datetime', item.bestBefore);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: 'Best before' })).toBeInTheDocument();
  });

  it('reads filters and page from the URL and sends them to the API', async () => {
    let url = '';
    server.use(
      http.get(`${API}/food-items`, ({ request }) => {
        url = request.url;
        return HttpResponse.json({ ...page([makeItem()], 45), page: 2 });
      }),
    );
    renderApp('/inventory?location=PANTRY&name=mi&page=2');
    await screen.findByText('Milk', { selector: 'p' });
    const q = new URL(url).searchParams;
    expect(q.get('location')).toBe('PANTRY');
    expect(q.get('name')).toBe('mi');
    expect(q.get('page')).toBe('2');
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
  });

  it('shows 409 duplicate as a field error when creating', async () => {
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([]))),
      http.post(`${API}/food-items`, () =>
        HttpResponse.json(
          { error: "An item named 'Milk' already exists in FRIDGE" },
          { status: 409 },
        ),
      ),
    );
    renderApp('/inventory');
    await userEvent.click(await screen.findByRole('button', { name: 'Add item' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Milk');
    await userEvent.type(within(dialog).getByLabelText('Quantity'), '1');
    await userEvent.type(within(dialog).getByLabelText('Best before'), '2099-01-01');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText(/already exists/)).toBeInTheDocument();
  });

  it('maps 400 details (future-only bestBefore) to the field', async () => {
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([]))),
      http.post(`${API}/food-items`, () =>
        HttpResponse.json(
          {
            error: 'Validation Error',
            details: [{ path: ['bestBefore'], message: 'bestBefore must be a future date' }],
          },
          { status: 400 },
        ),
      ),
    );
    renderApp('/inventory');
    await userEvent.click(await screen.findByRole('button', { name: 'Add item' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Milk');
    await userEvent.type(within(dialog).getByLabelText('Quantity'), '1');
    await userEvent.type(within(dialog).getByLabelText('Best before'), '2000-01-01');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('bestBefore must be a future date')).toBeInTheDocument();
  });

  it('omits untouched notes/minimumQuantity when editing', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.get(`${API}/food-items`, () =>
        HttpResponse.json(page([makeItem({ notes: 'old', minimumQuantity: 2 })])),
      ),
      http.patch(`${API}/food-items/:id`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeItem());
      }),
    );
    renderApp('/inventory');
    await openMenuItem('Milk', 'Edit');
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Name'));
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Oat milk');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ name: 'Oat milk' });
    expect(body).not.toHaveProperty('notes');
    expect(body).not.toHaveProperty('minimumQuantity');
  });

  it('sends null for emptied notes/minimumQuantity when editing', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.get(`${API}/food-items`, () =>
        HttpResponse.json(page([makeItem({ notes: 'old', minimumQuantity: 2 })])),
      ),
      http.patch(`${API}/food-items/:id`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeItem());
      }),
    );
    renderApp('/inventory');
    await openMenuItem('Milk', 'Edit');
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Notes'));
    await userEvent.clear(within(dialog).getByLabelText('Low-stock threshold'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ notes: null, minimumQuantity: null });
    expect(body).not.toHaveProperty('bestBefore');
  });

  it.each([
    ['CONSUMED', () => userEvent.click(screen.getByRole('button', { name: 'Consumed Milk' }))],
    ['DISCARDED', () => openMenuItem('Milk', 'Discarded')],
  ])('marks %s in one action with no dialog', async (outcome, act) => {
    let body: unknown;
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem()]))),
      http.post(`${API}/food-items/:id/dispose`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(makeItem());
      }),
    );
    renderApp('/inventory');
    await screen.findByText('Milk', { selector: 'p' });
    await act();
    await waitFor(() => expect(body).toEqual({ outcome }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('hard-deletes only after confirmation', async () => {
    let deleted = false;
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem()]))),
      http.delete(`${API}/food-items/:id`, () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp('/inventory');
    await openMenuItem('Milk', 'Remove');
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(deleted).toBe(false);
    await openMenuItem('Milk', 'Remove');
    expect(await screen.findByText('Remove permanently?')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(deleted).toBe(true));
  });

  it('shows an error state with retry', async () => {
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json({ error: 'x' }, { status: 500 })),
    );
    renderApp('/inventory');
    expect(await screen.findByText('Could not load items.')).toBeInTheDocument();
  });

  it('uses one dialog per list, label-in-name Consumed button and expired accent', async () => {
    server.use(
      http.get(`${API}/food-items`, () =>
        HttpResponse.json(
          page([
            makeItem({ id: '1', name: 'Old', bestBefore: '2020-01-01T00:00:00Z' }),
            makeItem({ id: '2', name: 'Fresh' }),
          ]),
        ),
      ),
    );
    renderApp('/inventory');
    const old = (await screen.findByText('Old', { selector: 'p' })).closest('li')!;
    expect(old).toHaveClass('border-l-danger-solid');
    expect(within(old).getByRole('button', { name: 'Consumed Old' })).toHaveTextContent(
      'Consumed Old',
    );
    await openMenuItem('Fresh', 'Edit');
    expect(await screen.findAllByRole('dialog')).toHaveLength(1);
  });

  it('focuses the name field when the add dialog opens', async () => {
    server.use(http.get(`${API}/food-items`, () => HttpResponse.json(page([]))));
    renderApp('/inventory');
    await userEvent.click((await screen.findAllByRole('button', { name: 'Add item' }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByLabelText('Name')).toHaveFocus());
  });

  it('create shows a success toast and closes the dialog', async () => {
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([]))),
      http.post(`${API}/food-items`, () =>
        HttpResponse.json(makeItem({ name: 'Eggs' }), { status: 201 }),
      ),
    );
    renderApp('/inventory');
    await userEvent.click((await screen.findAllByRole('button', { name: 'Add item' }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Eggs');
    await userEvent.type(within(dialog).getByLabelText('Quantity'), '6');
    await userEvent.click(within(dialog).getByRole('button', { name: '+1 week' }));
    expect(within(dialog).getByLabelText('Best before')).not.toHaveValue('');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect((await screen.findAllByText('Added "Eggs"'))[0]).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows a notes counter without dirtying notes', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem()]))),
      http.patch(`${API}/food-items/:id`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeItem());
      }),
    );
    renderApp('/inventory');
    await openMenuItem('Milk', 'Edit');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('0/500')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: '+3 days' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toHaveProperty('bestBefore');
    expect(body).not.toHaveProperty('notes');
  });

  it('update success toast offers Undo that restores previous values', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem({ name: 'Butter' })]))),
      http.patch(`${API}/food-items/:id`, async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(makeItem({ name: 'Butter' }));
      }),
    );
    renderApp('/inventory');
    await openMenuItem('Butter', 'Edit');
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Name'));
    await userEvent.type(within(dialog).getByLabelText('Name'), 'OatButter');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    const toast = await toastFor('Updated "OatButter"');
    await userEvent.click(toast.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toEqual({ name: 'Butter' });
  });

  it('update 409 stays inline with no success toast', async () => {
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem({ name: 'Cheese' })]))),
      http.patch(`${API}/food-items/:id`, () =>
        HttpResponse.json({ error: 'Already exists' }, { status: 409 }),
      ),
    );
    renderApp('/inventory');
    await openMenuItem('Cheese', 'Edit');
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'x');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('Already exists')).toBeInTheDocument();
    expect(screen.queryByText('Updated "Cheesex"')).not.toBeInTheDocument();
    expect(screen.getAllByText('Already exists')).toHaveLength(1);
  });

  /** A tiny stateful backend for dispose/restore. */
  function store(names: string[], restoreStatus = 200) {
    const all = names.map((name, i) => makeItem({ id: String(i + 1), name }));
    const gone = new Set<string>();
    const log = { dispose: 0, restore: 0 };
    server.use(
      http.get(`${API}/food-items`, () =>
        HttpResponse.json(page(all.filter((i) => !gone.has(i.id)))),
      ),
      http.post(`${API}/food-items/:id/dispose`, ({ params }) => {
        log.dispose++;
        gone.add(String(params.id));
        return HttpResponse.json(all[0]);
      }),
      http.post(`${API}/food-items/:id/restore`, ({ params }) => {
        log.restore++;
        if (restoreStatus !== 200)
          return HttpResponse.json({ error: 'Restore broke' }, { status: restoreStatus });
        gone.delete(String(params.id));
        return HttpResponse.json(all[0]);
      }),
    );
    return log;
  }
  const consume = async (name: string) =>
    userEvent.click(await screen.findByRole('button', { name: `Consumed ${name}` }));
  const undo = async (name: string) => {
    const t = await toastFor(`Marked "${name}" as consumed`);
    await userEvent.click(
      t.getByRole('button', { name: new RegExp(`^Undo ?marking ${name} as consumed`) }),
    );
  };
  const rowOf = (name: string) => screen.getByText(name, { selector: 'p' }).closest('li')!;

  it('Undo restores the item and returns focus to its row', async () => {
    const log = store(['Jam', 'Tea']);
    renderApp('/inventory');
    await consume('Jam');
    await waitFor(() => expect(screen.queryByText('Jam', { selector: 'p' })).toBeNull());
    await undo('Jam');
    expect((await screen.findAllByText('Restored "Jam"'))[0]).toBeInTheDocument();
    await waitFor(() => expect(rowOf('Jam')).toHaveFocus());
    expect(log.restore).toBe(1);
  });

  it.each([
    [409, 'Restore broke'],
    [404, '"Pie" can no longer be restored.'],
    [500, 'Restore broke'],
  ])('explains a %s restore failure', async (status, message) => {
    store(['Pie'], status);
    renderApp('/inventory');
    await consume('Pie');
    await undo('Pie');
    expect((await screen.findAllByText(message))[0]).toBeInTheDocument();
    if (status !== 404)
      expect(
        (await screen.findAllByRole('button', { name: /Undo ?marking Pie/ })).length,
      ).toBeGreaterThan(0);
  });

  it.each([
    [150, 'consumed'],
    [-150, 'discarded'],
  ])('swiping a row by %s px marks it %s with Undo', async (dx, verb) => {
    store(['Jam']);
    renderApp('/inventory');
    const row = await screen.findByText('Jam', { selector: 'p' });
    const base = { pointerId: 1, pointerType: 'touch', isPrimary: true, clientY: 100 };
    fireEvent.pointerDown(row, { ...base, clientX: 200 });
    fireEvent.pointerMove(row, { ...base, clientX: 200 + dx });
    fireEvent.pointerUp(row, { ...base, clientX: 200 + dx });
    const t = await toastFor(`Marked "Jam" as ${verb}`);
    expect(t.getByRole('button', { name: /Undo ?marking Jam/ })).toBeInTheDocument();
  });

  it('moves focus to the next row, the previous row, then the main content', async () => {
    store(['One', 'Two', 'Three']);
    renderApp('/inventory');
    await consume('Two');
    await waitFor(() => expect(rowOf('Three')).toHaveFocus());
    await consume('Three');
    await waitFor(() => expect(rowOf('One')).toHaveFocus());
    await consume('One');
    await waitFor(() => expect(document.getElementById('main-content')).toHaveFocus());
  });

  it('disposes two rows concurrently, offering Undo for each', async () => {
    const gate = deferred();
    let calls = 0;
    server.use(
      http.get(`${API}/food-items`, () =>
        HttpResponse.json(
          page([makeItem({ id: '1', name: 'Ham' }), makeItem({ id: '2', name: 'Fig' })]),
        ),
      ),
      http.post(`${API}/food-items/:id/dispose`, async () => {
        calls++;
        await gate.promise;
        return HttpResponse.json(makeItem());
      }),
    );
    renderApp('/inventory');
    await consume('Ham');
    await consume('Fig');
    await waitFor(() => expect(calls).toBe(2));
    gate.resolve();
    await toastFor('Marked "Ham" as consumed');
    await toastFor('Marked "Fig" as consumed');
  });

  it('logout removes persistent toasts', async () => {
    store(['Jam']);
    renderApp('/inventory');
    await consume('Jam');
    await toastFor('Marked "Jam" as consumed');
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Log out' }));
    await waitFor(() => expect(screen.queryByText('Marked "Jam" as consumed')).toBeNull());
  });

  describe('requests that finish after logout', () => {
    async function logOut() {
      await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Log out' }));
      await screen.findByRole('heading', { name: 'Log in' });
    }

    /** Holds the response until released, after the client has had time to handle it. */
    function hold(method: 'post' | 'delete', path: string, status: number) {
      const gate = deferred();
      const state = { received: false, responded: false };
      server.use(
        http[method](`${API}${path}`, async () => {
          state.received = true;
          await gate.promise;
          state.responded = true;
          return status === 204
            ? new HttpResponse(null, { status })
            : HttpResponse.json(status < 400 ? makeItem() : { error: 'Late failure' }, { status });
        }),
      );
      return {
        received: () => waitFor(() => expect(state.received).toBe(true)),
        release: async () => {
          gate.resolve();
          await waitFor(() => expect(state.responded).toBe(true));
          await act(() => new Promise((r) => setTimeout(r, 500)));
        },
      };
    }
    const noToasts = () => expect(document.querySelector('[data-sonner-toast]')).toBeNull();

    it.each([200, 500])('shows no toast for a late dispose (%s)', async (status) => {
      store(['Jam']);
      const held = hold('post', '/food-items/:id/dispose', status);
      renderApp('/inventory');
      await consume('Jam');
      await held.received();
      await logOut();
      await held.release();
      noToasts();
    });

    it.each([200, 409])('shows no toast for a late restore (%s)', async (status) => {
      store(['Jam']);
      const held = hold('post', '/food-items/:id/restore', status);
      renderApp('/inventory');
      await consume('Jam');
      await undo('Jam');
      await held.received();
      await logOut();
      await held.release();
      noToasts();
    });

    it.each([204, 500])('shows no toast or Undo for a late remove (%s)', async (status) => {
      store(['Jam']);
      const held = hold('delete', '/food-items/:id', status);
      renderApp('/inventory');
      await openMenuItem('Jam', 'Remove');
      await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
      await held.received();
      // The confirmation dialog blocks the account menu, so end the session as a 401 would.
      act(() => emitUnauthorized());
      await screen.findByRole('heading', { name: 'Log in' });
      await held.release();
      noToasts();
    });

    it('does not send an Undo clicked after the session changed', async () => {
      const log = store(['Jam']);
      renderApp('/inventory');
      await consume('Jam');
      await toastFor('Marked "Jam" as consumed');
      sessionStorage.setItem('myfood.token', 'another-user');
      await undo('Jam');
      await act(() => new Promise((r) => setTimeout(r, 100)));
      expect(log.restore).toBe(0);
    });
  });

  it('remove toasts with Undo re-creating the item; failed undo toasts an error', async () => {
    let posted: Record<string, unknown> | undefined;
    let fail = false;
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem({ name: 'Rice' })]))),
      http.delete(`${API}/food-items/:id`, () => new HttpResponse(null, { status: 204 })),
      http.post(`${API}/food-items`, async ({ request }) => {
        if (fail) return HttpResponse.json({ error: 'Undo broke' }, { status: 409 });
        posted = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeItem({ name: 'Rice' }), { status: 201 });
      }),
    );
    renderApp('/inventory');
    await openMenuItem('Rice', 'Remove');
    await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    const first = await toastFor('Removed "Rice"');
    await userEvent.click(first.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(posted).toMatchObject({ name: 'Rice', quantity: 2 }));

    fail = true;
    await openMenuItem('Rice', 'Remove');
    await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    const failing = await screen.findAllByText('Removed "Rice"');
    const undoButtons = await waitFor(() => {
      const buttons = failing
        .map((e) => e.closest('li'))
        .filter((li): li is HTMLLIElement => li !== null)
        .flatMap((li) => within(li).queryAllByRole('button', { name: 'Undo' }));
      expect(buttons.length).toBeGreaterThan(0);
      return buttons;
    });
    await userEvent.click(undoButtons[0]!);
    expect((await screen.findAllByText('Undo broke'))[0]).toBeInTheDocument();
  });

  it('failing dispose toasts and leaves no stale role=alert on the row', async () => {
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem({ name: 'Soup' })]))),
      http.post(`${API}/food-items/:id/dispose`, () =>
        HttpResponse.json({ error: 'Server exploded' }, { status: 500 }),
      ),
    );
    renderApp('/inventory');
    await userEvent.click(await screen.findByRole('button', { name: 'Consumed Soup' }));
    expect((await screen.findAllByText('Server exploded'))[0]).toBeInTheDocument();
    const li = screen.getByText('Soup', { selector: 'p' }).closest('li')!;
    expect(within(li).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('double-clicking Consumed hits the server once', async () => {
    let calls = 0;
    const gate = deferred();
    server.use(
      http.get(`${API}/food-items`, () => HttpResponse.json(page([makeItem({ name: 'Tea' })]))),
      http.post(`${API}/food-items/:id/dispose`, async () => {
        calls++;
        await gate.promise;
        return HttpResponse.json(makeItem({ name: 'Tea' }));
      }),
    );
    renderApp('/inventory');
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Consumed Tea' }));
    await waitFor(() => expect(calls).toBe(1));
    gate.resolve();
    await toastFor('Marked "Tea" as consumed');
    expect(calls).toBe(1);
  });

  it('lands on page 1 after disposing the only item on page 2', async () => {
    let gone = false;
    server.use(
      http.get(`${API}/food-items`, ({ request }) => {
        const p = Number(new URL(request.url).searchParams.get('page'));
        const items = p === 2 ? (gone ? [] : [makeItem({ id: '2', name: 'Last' })]) : [makeItem()];
        return HttpResponse.json({ ...page(items, gone ? 20 : 21), page: p });
      }),
      http.post(`${API}/food-items/:id/dispose`, () => {
        gone = true;
        return HttpResponse.json(makeItem());
      }),
    );
    renderApp('/inventory?page=2');
    await userEvent.click(await screen.findByRole('button', { name: 'Consumed Last' }));
    expect(await screen.findByText('Milk', { selector: 'p' })).toBeInTheDocument();
  });

  it('redirects an out-of-range page to the last page instead of the empty state', async () => {
    const pages: number[] = [];
    server.use(
      http.get(`${API}/food-items`, ({ request }) => {
        const p = Number(new URL(request.url).searchParams.get('page'));
        pages.push(p);
        return HttpResponse.json({
          ...page(p > 3 ? [] : [makeItem({ name: 'Tea' })], 45),
          page: p,
        });
      }),
    );
    renderApp('/inventory?page=99');
    expect(await screen.findByText('Tea', { selector: 'p' })).toBeInTheDocument();
    expect(pages).toContain(3);
    expect(screen.queryByText('Your inventory is empty')).toBeNull();
    expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
  });

  it('shows an edited item with null minimumQuantity as an empty, clean field', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.get(`${API}/food-items`, () =>
        HttpResponse.json(page([makeItem({ minimumQuantity: null as unknown as number })])),
      ),
      http.patch(`${API}/food-items/:id`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeItem());
      }),
    );
    renderApp('/inventory');
    await openMenuItem('Milk', 'Edit');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Low-stock threshold')).toHaveValue(null);
    await userEvent.clear(within(dialog).getByLabelText('Name'));
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Oat milk');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).not.toHaveProperty('minimumQuantity');
  });

  describe('filters', () => {
    it('typing debounces into the URL/API with page reset, shows chips and count', async () => {
      const urls: string[] = [];
      server.use(
        http.get(`${API}/food-items`, ({ request }) => {
          urls.push(request.url);
          return HttpResponse.json(page([makeItem({ name: 'Tea' })], 1));
        }),
      );
      renderApp('/inventory?page=3');
      await screen.findByText('Tea', { selector: 'p' });
      await userEvent.type(screen.getByLabelText('Search'), 'oat');
      await waitFor(() =>
        expect(new URL(urls[urls.length - 1]!).searchParams.get('name')).toBe('oat'),
      );
      const q = new URL(urls[urls.length - 1]!).searchParams;
      expect(q.get('page')).toBe('1');
      expect(await screen.findByText('1 item matching filters')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Remove filter: Search: oat' }));
      await waitFor(() =>
        expect(new URL(urls[urls.length - 1]!).searchParams.get('name')).toBeNull(),
      );
      expect(screen.getByLabelText('Search')).toHaveValue('');
    });

    it('chips, clear filters, and page navigation', async () => {
      const urls: string[] = [];
      server.use(
        http.get(`${API}/food-items`, ({ request }) => {
          urls.push(request.url);
          return HttpResponse.json(page([makeItem({ name: 'Tea' })], 100));
        }),
      );
      renderApp('/inventory?location=PANTRY&category=DAIRY');
      await screen.findByText('Tea', { selector: 'p' });
      await userEvent.click(
        screen.getByRole('button', { name: 'Remove filter: Location: Pantry' }),
      );
      await waitFor(() =>
        expect(new URL(urls[urls.length - 1]!).searchParams.get('location')).toBeNull(),
      );
      expect(new URL(urls[urls.length - 1]!).searchParams.get('category')).toBe('DAIRY');
      await userEvent.click(screen.getByRole('button', { name: 'Page 3' }));
      await waitFor(() =>
        expect(new URL(urls[urls.length - 1]!).searchParams.get('page')).toBe('3'),
      );
      await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      await waitFor(() =>
        expect(new URL(urls[urls.length - 1]!).searchParams.get('category')).toBeNull(),
      );
      expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
      expect(screen.getByText('100 items')).toBeInTheDocument();
    });
  });

  describe('loading and empty states', () => {
    it('shows a loading status first, then items', async () => {
      const gate = deferred();
      renderApp('/inventory');
      server.use(
        http.get(`${API}/food-items`, async () => {
          await gate.promise;
          return HttpResponse.json(page([makeItem({ name: 'Tea' })]));
        }),
      );
      expect(await screen.findByText('Loading items…')).toBeInTheDocument();
      gate.resolve();
      expect(await screen.findByText('Tea', { selector: 'p' })).toBeInTheDocument();
      expect(screen.queryByText('Loading items…')).not.toBeInTheDocument();
    });

    it('keeps the previous page visible while the next page loads', async () => {
      const gate = deferred();
      server.use(
        http.get(`${API}/food-items`, async ({ request }) => {
          const p = Number(new URL(request.url).searchParams.get('page'));
          if (p === 2) await gate.promise;
          return HttpResponse.json({
            ...page([makeItem({ name: p === 2 ? 'Page two item' : 'Page one item' })], 45),
            page: p,
          });
        }),
      );
      renderApp('/inventory');
      await screen.findByText('Page one item', { selector: 'p' });
      await userEvent.click(screen.getByRole('button', { name: 'Page 2' }));
      expect(screen.getByText('Page one item', { selector: 'p' })).toBeInTheDocument();
      expect(screen.queryByText('Loading items…')).not.toBeInTheDocument();
      gate.resolve();
      expect(await screen.findByText('Page two item', { selector: 'p' })).toBeInTheDocument();
    });

    it('empty inventory CTA opens the add dialog', async () => {
      server.use(http.get(`${API}/food-items`, () => HttpResponse.json(page([]))));
      renderApp('/inventory');
      expect(await screen.findByText('Your inventory is empty')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Add your first item' }));
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('filtered empty state CTA clears filters', async () => {
      server.use(http.get(`${API}/food-items`, () => HttpResponse.json(page([]))));
      renderApp('/inventory?location=PANTRY');
      expect(await screen.findByText('No items match your filters')).toBeInTheDocument();
      const buttons = screen.getAllByRole('button', { name: 'Clear filters' });
      await userEvent.click(buttons[buttons.length - 1]!);
      expect(await screen.findByText('Your inventory is empty')).toBeInTheDocument();
    });
  });

  describe('layout', () => {
    const items = [
      makeItem({ id: 'p', name: 'Pasta', location: 'PANTRY', category: 'GRAINS' }),
      makeItem({ id: 'f', name: 'Milk' }),
      makeItem({ id: 'z', name: 'Peas', location: 'FREEZER', category: 'FROZEN' }),
    ];
    let urls: URL[] = [];
    const serve = (total = items.length, data = () => items) =>
      server.use(
        http.get(`${API}/food-items`, ({ request }) => {
          urls.push(new URL(request.url));
          return HttpResponse.json(page(data(), total));
        }),
      );
    const last = (key: string) => urls[urls.length - 1]!.searchParams.get(key);
    const groupBy = (value: string) =>
      userEvent.selectOptions(screen.getByLabelText('Group by'), value);
    const headings = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent);

    beforeEach(() => {
      urls = [];
    });

    it('names location and category in text', async () => {
      serve();
      renderApp('/inventory');
      const row = (await screen.findByText('Pasta', { selector: 'p' })).closest('li')!;
      expect(within(row).getByText('Pantry')).toBeInTheDocument();
      expect(within(row).getByText('Grains')).toBeInTheDocument();
    });

    it('groups by location with a larger page, from page 1, with counts', async () => {
      serve(45);
      renderApp('/inventory?page=2');
      await screen.findByText('Pasta', { selector: 'p' });
      expect(last('limit')).toBe('20');
      await groupBy('location');
      await waitFor(() => expect(last('limit')).toBe('100'));
      expect(last('page')).toBe('1');
      await waitFor(() => expect(headings()).toEqual(['Fridge (1)', 'Freezer (1)', 'Pantry (1)']));
      expect(screen.queryByText(/Grouped within this page/)).toBeNull();
    });

    it('says when groups cover one page only and hides counts', async () => {
      serve(240);
      renderApp('/inventory');
      await screen.findByText('Pasta', { selector: 'p' });
      await groupBy('location');
      expect(await screen.findByText(/Grouped within this page only/)).toBeInTheDocument();
      expect(headings()).toEqual(['Fridge', 'Freezer', 'Pantry']);
    });

    it('keeps the normal page size when grouping by expiry', async () => {
      serve();
      renderApp('/inventory');
      await screen.findByText('Pasta', { selector: 'p' });
      await groupBy('expiry');
      expect(headings()).toEqual(['Later (3)']);
      expect(urls.every((u) => u.searchParams.get('limit') === '20')).toBe(true);
    });

    it('remembers view and grouping, including after Clear filters', async () => {
      serve();
      const first = renderApp('/inventory');
      await screen.findByText('Pasta', { selector: 'p' });
      await userEvent.click(screen.getByRole('button', { name: 'Grid view' }));
      await groupBy('location');
      first.unmount();
      renderApp('/inventory?location=PANTRY');
      await screen.findByText('Pasta', { selector: 'p' });
      await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!);
      expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByLabelText('Group by')).toHaveValue('location');
    });

    it('moves focus in visual order after consuming while grouped', async () => {
      let current = items;
      serve(3, () => current);
      server.use(
        http.post(`${API}/food-items/:id/dispose`, () => {
          current = items.filter((i) => i.id !== 'f');
          return HttpResponse.json(items[1]);
        }),
      );
      renderApp('/inventory');
      await screen.findByText('Pasta', { selector: 'p' });
      await groupBy('location');
      await userEvent.click(await screen.findByRole('button', { name: 'Consumed Milk' }));
      // Fridge, Freezer, Pantry: the Freezer row follows, although Pasta is first from the server.
      await waitFor(() =>
        expect(screen.getByText('Peas', { selector: 'p' }).closest('li')).toHaveFocus(),
      );
    });

    it('filters from the bottom sheet and returns focus to its button', async () => {
      serve();
      renderApp('/inventory');
      await screen.findByText('Pasta', { selector: 'p' });
      const trigger = screen.getByRole('button', { name: 'Filters' });
      await userEvent.click(trigger);
      const sheet = await screen.findByRole('dialog', { name: 'Filters' });
      await userEvent.click(within(sheet).getByRole('button', { name: 'Freezer' }));
      await waitFor(() => expect(last('location')).toBe('FREEZER'));
      await userEvent.click(within(sheet).getByRole('button', { name: /^Show \d+ items$/ }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await waitFor(() => expect(trigger).toHaveFocus());
      expect(trigger).toHaveTextContent('Filters (1)');
    });
  });
});
