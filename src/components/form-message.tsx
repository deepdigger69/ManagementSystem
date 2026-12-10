import { CircleAlert, CircleCheck } from "lucide-react";
import type { FormState } from "@/lib/form";

export function FormMessage({ state }: { state: FormState }) {
  if (state?.error)
    return (
      <p className="flex items-center gap-1.5 text-sm text-red-600" role="alert">
        <CircleAlert className="size-4 shrink-0" />
        {state.error}
      </p>
    );
  if (state?.ok)
    return (
      <p className="flex items-center gap-1.5 text-sm text-emerald-600" role="status">
        <CircleCheck className="size-4 shrink-0" />
        {state.ok}
      </p>
    );
  return null;
}
