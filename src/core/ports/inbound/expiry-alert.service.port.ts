import { ExpiryAlert } from '../../domain/expiry-alert.js';

export interface ExpiryAlertServicePort {
  /**
   * Returns all items expiring within the window, including already-expired
   * items. Window precedence: explicit `withinDays` > the user's
   * `alertWithinDays` setting > `options.fallbackDays` > service default (7).
   */
  getAlerts(
    userId: string,
    withinDays?: number,
    options?: { fallbackDays?: number },
  ): Promise<ExpiryAlert[]>;

  /** The window used when no explicit `withinDays` is given. */
  getWindowDays(userId: string, options?: { fallbackDays?: number }): Promise<number>;
}
