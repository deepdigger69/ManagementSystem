import { Crown, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Role } from "@/lib/roles";

/** Owner / admin badge (their job title when set, e.g. "CEO"), or one badge per employee type. */
export function RoleBadge({ role, types, title }: { role: Role; types?: string[]; title?: string | null }) {
  if (role === "OWNER")
    return (
      <Badge tone="violet">
        <Crown /> {title || "Owner"}
      </Badge>
    );
  if (role === "ADMIN")
    return (
      <Badge tone="blue">
        <ShieldCheck /> {title || "Administrator"}
      </Badge>
    );
  if (!types?.length) return <Badge>Employee · no type</Badge>;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {types.map((t) => (
        <Badge key={t}>{t}</Badge>
      ))}
    </span>
  );
}

/** "CEO" (title), "Owner", "Administrator", "Bidder", "Bidder & Caller"… */
export function roleLabel(role: Role, types?: string[] | null, title?: string | null) {
  if (role === "OWNER") return title || "Owner";
  if (role === "ADMIN") return title || "Administrator";
  return types?.length ? types.join(" & ") : "Employee";
}
