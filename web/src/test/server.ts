import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { API } from './fixtures';

export const server = setupServer(
  http.get(`${API}/alerts/window`, () => HttpResponse.json({ withinDays: 7 })),
);
