"use client";

import { useState, useTransition } from "react";

/**
 * Like React's useActionState, but submits via onSubmit so the form is NOT
 * cleared when the server returns an error (React resets `action=` forms).
 *
 *   const [state, onSubmit, pending] = useFormAction(saveThing);
 *   <form onSubmit={onSubmit}>…</form>
 */
export function useFormAction<S>(
  action: (prev: S, formData: FormData) => Promise<S>,
  options: { resetOnSuccess?: boolean } = {},
) {
  const [state, setState] = useState<S | undefined>();
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await action(state as S, formData);
      setState(result);
      const ok = !!result && typeof result === "object" && "ok" in result && !!(result as { ok?: unknown }).ok;
      if (options.resetOnSuccess && ok) form.reset();
    });
  }

  return [state, onSubmit, pending] as const;
}
