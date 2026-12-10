import type { BadgeTone } from "@/components/ui/badge";

export const OFFER_STATUSES = {
  PENDING: { label: "Pending decision", tone: "amber" as BadgeTone },
  NEGOTIATING: { label: "Negotiating", tone: "violet" as BadgeTone },
  ACCEPTED: { label: "Accepted", tone: "green" as BadgeTone },
  DECLINED: { label: "Declined", tone: "gray" as BadgeTone },
  WITHDRAWN: { label: "Withdrawn", tone: "red" as BadgeTone },
} as const;
export type OfferStatusKey = keyof typeof OFFER_STATUSES;
export const OFFER_STATUS_KEYS = Object.keys(OFFER_STATUSES) as OfferStatusKey[];

export const EMPLOYMENT_TYPES = {
  FULL_TIME: "Full-time",
  CONTRACT: "Contract",
  CONTRACT_TO_HIRE: "Contract-to-hire",
  PART_TIME: "Part-time",
  FREELANCE: "Freelance",
} as const;
export type EmploymentTypeKey = keyof typeof EMPLOYMENT_TYPES;

export const WORK_MODES = { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "On-site" } as const;
export type WorkModeKey = keyof typeof WORK_MODES;

export const PAY_PERIODS = { YEAR: "per year", MONTH: "per month", HOUR: "per hour" } as const;
export type PayPeriodKey = keyof typeof PAY_PERIODS;

export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "CHF", "INR", "JPY"] as const;

/** "$120,000 / year" */
export function formatPay(amount: number | null, period: PayPeriodKey | null, currency: string) {
  if (amount === null || amount === undefined) return null;
  let money: string;
  try {
    money = new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
  } catch {
    money = `${amount.toLocaleString("en-US")} ${currency}`;
  }
  const unit = period ? { YEAR: "yr", MONTH: "mo", HOUR: "hr" }[period] : null;
  return unit ? `${money} / ${unit}` : money;
}

/** Yearly value so offers paid by hour / month / year can be compared (2,080 work hours a year). */
export function annualPay(amount: number | null, period: PayPeriodKey | null) {
  if (amount === null || amount === undefined || !period) return null;
  return period === "YEAR" ? amount : period === "MONTH" ? amount * 12 : amount * 2080;
}
