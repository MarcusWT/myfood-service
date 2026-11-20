import { HealthCheckPort } from '../../../core/ports/outbound/health-check.port.js';

/** Anything that can verify its own connection, throwing when unusable. */
export interface PingablePort {
  ping(): void | Promise<void>;
}

/**
 * Readiness check backed by a real SQLite connection. Calls `ping()` (a trivial
 * `SELECT 1` on the SQLite repository) so a stale/closed/corrupted
 * connection is caught rather than assumed healthy.
 */
export class SqliteHealthCheckAdapter implements HealthCheckPort {
  constructor(private readonly target: PingablePort) {}

  async checkReadiness(): Promise<boolean> {
    try {
      await this.target.ping();
      return true;
    } catch {
      return false;
    }
  }
}
