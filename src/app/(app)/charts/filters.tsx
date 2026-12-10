"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";

/** Whole team or one person (for people who can see everyone). Keeps the chosen period. */
export function PersonPicker({ people, person }: { people: { id: string; name: string; kind: string }[]; person: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();

  function pick(id: string) {
    const next = new URLSearchParams(sp);
    if (id) next.set("person", id);
    else next.delete("person");
    start(() => router.push(`${pathname}?${next}`, { scroll: false }));
  }

  return (
    <div className="flex items-center gap-2">
      {pending && <Loader2 className="size-4 animate-spin text-slate-400" />}
      <select aria-label="Person" value={person} onChange={(e) => pick(e.target.value)} className="input h-9 w-auto min-w-48">
        <option value="">Whole team</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {p.kind}
          </option>
        ))}
      </select>
    </div>
  );
}
