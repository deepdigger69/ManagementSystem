/** Full-time year: 40 hours × 52 weeks. */
export const HOURS_PER_YEAR = 2080;

export function annualFromHourly(hourly: number | null | undefined) {
  return hourly == null || !Number.isFinite(hourly) ? null : Math.round(hourly * HOURS_PER_YEAR);
}

export function usd(amount: number, decimals = 0) {
  return amount.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
