import type { EmploymentTypeKey, OfferStatusKey, PayPeriodKey, WorkModeKey } from "@/lib/offer-types";
import type { InterviewTypeKey } from "@/lib/interview-types";

/** Values sent from the offer dialog. Dates are "YYYY-MM-DD". */
export type OfferInput = {
  bidId: string;
  /** The interview the offer came after (marked Passed). */
  interviewId?: string;
  companyName: string;
  position?: string;
  employmentType: EmploymentTypeKey | "";
  workMode?: WorkModeKey | "";
  location?: string;
  payAmount?: string;
  payPeriod?: PayPeriodKey | "";
  payCurrency: string;
  offeredAt: string;
  deadline?: string;
  startDate?: string;
  status: OfferStatusKey;
  notes?: string;
};

/** One row on the Offers page. */
export type OfferRow = Omit<OfferInput, "payAmount" | "employmentType" | "workMode" | "payPeriod"> & {
  id: string;
  employmentType: EmploymentTypeKey;
  workMode: WorkModeKey | null;
  payAmount: number | null;
  payPeriod: PayPeriodKey | null;
  bidderName: string;
  callerName: string | null;
  profileName: string | null;
  rounds: { type: InterviewTypeKey; result: string }[];
  canEdit: boolean;
};
