import { describe, it, expect } from 'vitest';
import http from 'node:http';
import { __foreignPortsForTest } from './loopback-listen.js';

describe('test setup: foreign loopback listeners are avoided', () => {
  it('listen(0) never returns a port a foreign process already listens on', async () => {
    for (let i = 0; i < 200; i++) {
      const server = http.createServer();
      await new Promise<void>((resolve) => server.listen(0, resolve));
      const port = (server.address() as { port: number }).port;
      server.close();
      expect(__foreignPortsForTest.has(port)).toBe(false);
    }
  });
});
