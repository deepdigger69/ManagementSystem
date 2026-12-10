import { z } from "zod";

/** Validation for the interview dialog (create and edit). */
export const InterviewSchema = z
  .object({
    type: z.enum(["RA", "RP", "RV", "HR", "TC", "FN"]),
    linkType: z.enum(["MEETING", "CALENDAR"]),
    bookingUrl: z.string().trim().max(2000).optional(),
    scheduledAt: z.iso
      .datetime({ offset: true, message: "Pick the interview date and time" })
      .transform((v) => new Date(v))
      .nullable(),
    durationMinutes: z.coerce.number().int().min(5, "Duration must be at least 5 minutes").max(600),
    companyName: z.string().trim().min(1, "Company name is required").max(200),
    recruiterName: z.string().trim().max(200).optional(),
    recruiterEmail: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || z.email().safeParse(v).success, "Invalid recruiter email"),
    meetingUrl: z.string().trim().max(2000).optional(),
    receivedMail: z.string().trim().max(20000).optional(),
    notes: z.string().trim().max(5000).optional(),
    ownerId: z.string().min(1).nullable(),
    job: z.object({ jobUrl: z.string().nullable(), profileId: z.string().nullable() }).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.linkType === "MEETING" && !d.scheduledAt) {
      ctx.addIssue({ code: "custom", message: "A meeting link needs the date and time" });
    }
    if (d.linkType === "CALENDAR" && !d.bookingUrl) {
      ctx.addIssue({ code: "custom", message: "Paste the calendar link the caller books the time with" });
    }
  });

export type ParsedInterview = z.output<typeof InterviewSchema>;

export const emptyToNull = (v: string | undefined) => (v ? v : null);
