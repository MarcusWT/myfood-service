import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { API } from './fixtures';

export const server = setupServer(
  http.get(`${API}/stats/waste`, () =>
    HttpResponse.json({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-04-01T00:00:00.000Z',
      totals: { consumed: 0, discarded: 0, total: 0, wasteRate: 0 },
      byCategory: [],
      byMonth: [],
    }),
  ),
  http.get(`${API}/alerts/window`, () => HttpResponse.json({ withinDays: 7 })),
);
