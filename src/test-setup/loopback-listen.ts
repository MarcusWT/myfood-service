import { execFileSync } from 'node:child_process';
import { Server, createServer } from 'node:net';

// supertest calls `app.listen(0)` and then connects to 127.0.0.1:<port>. On macOS a wildcard bind
// succeeds even when a foreign process already listens on 127.0.0.1:<same port>, so every so often
// a request reached that other process (random 200/401 responses in the suite). We snapshot the
// foreign loopback listeners once and make `listen(0)` skip kernel-assigned ports that collide.
function foreignListeningPorts(): Set<number> {
  const ports = new Set<number>();
  try {
    const out = execFileSync('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-Fn'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    });
    for (const m of out.matchAll(/^n.*:(\d+)$/gm)) ports.add(Number(m[1]));
  } catch {
    // lsof unavailable: fall back to plain kernel-assigned ports
  }
  return ports;
}

const busy = foreignListeningPorts();
const originalListen = Server.prototype.listen as (this: Server, ...args: unknown[]) => Server;
const held: Server[] = [];

Server.prototype.listen = function patchedListen(this: Server, ...args: unknown[]): Server {
  if (busy.size > 0 && args[0] === 0 && (args.length === 1 || typeof args[1] === 'function')) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const probe = originalListen.call(createServer(), 0);
      const port = (probe.address() as { port: number } | null)?.port;
      if (port === undefined) {
        probe.close();
        break;
      }
      if (busy.has(port)) {
        held.push(probe);
        continue;
      }
      probe.close();
      return originalListen.call(this, port, ...args.slice(1));
    }
  }
  return originalListen.call(this, ...args);
} as typeof Server.prototype.listen;

export const __foreignPortsForTest = busy;
