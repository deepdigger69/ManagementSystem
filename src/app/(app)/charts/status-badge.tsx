import { Check, Coffee, X } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { PACE_INFO } from "@/lib/plans";

const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  ...PACE_INFO,
  completed: { label: "Completed", tone: "green" },
  missed: { label: "Missed", tone: "red" },
  "no-plan": { label: "No plan", tone: "gray" },
  "day-off": { label: "Day off", tone: "gray" },
  "in-progress": { label: "In progress", tone: "blue" },
};

/** Plan status with a label (and an icon for done / missed), never color alone. */
export function PlanStatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS["no-plan"];
  return (
    <Badge tone={s.tone} dot={!["completed", "missed", "day-off"].includes(status)}>
      {status === "completed" && <Check className="size-3" />}
      {status === "missed" && <X className="size-3" />}
      {status === "day-off" && <Coffee className="size-3" />}
      {s.label}
    </Badge>
  );
}
