/** A fixed scale: items have no purchase date to measure their own lifetime from. */
export const FRESHNESS_HORIZON_DAYS = 14;

/** Share of the horizon left, counting today as one day. `days` comes from `daysUntil()`. */
export function freshnessFraction(days: number): number {
  const total = FRESHNESS_HORIZON_DAYS + 1;
  return days < 0 ? 0 : Math.min(days + 1, total) / total;
}
