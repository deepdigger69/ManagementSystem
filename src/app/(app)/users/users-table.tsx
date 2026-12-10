"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, MessageCircle, Phone, Search, Send, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { RoleBadge } from "@/components/ui/role-badge";
import type { Role } from "@/lib/roles";
import type { Presence } from "@/lib/presence";
import { PresenceLabel } from "@/components/presence";
import { EmptyState } from "@/components/ui/empty-state";

type Row = {
  id: string;
  nickname: string;
  name: string | null;
  email: string;
  role: Role;
  typeNames: string[];
  title: string | null;
  telegram: string | null;
  whatsapp: string | null;
  phone: string | null;
  isActive: boolean;
  presence: Presence;
  presenceSince: string | null;
  createdAt: string;
};

/** Live status, or "disabled" for accounts that can't sign in. */
const statusOf = (u: Row) => (u.isActive ? u.presence : "disabled");

export function UsersTable({ users, types, currentUserId }: { users: Row[]; types: string[]; currentUserId: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");

  // Keep the status column live.
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), 30_000);
    return () => clearInterval(timer);
  }, [router]);
  const statusCount = (s: string) => users.filter((u) => statusOf(u) === s).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (status !== "all" && statusOf(u) !== status) return false;
      if (type === "owner" && u.role !== "OWNER") return false;
      if (type === "admin" && u.role !== "ADMIN") return false;
      if (type.startsWith("type:") && (u.role !== "EMPLOYEE" || !u.typeNames.includes(type.slice(5)))) return false;
      if (!q) return true;
      return [u.nickname, u.name, u.email, u.telegram, u.whatsapp, u.phone].some((v) => v?.toLowerCase().includes(q));
    });
  }, [users, query, type, status]);

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, contact…"
            className="input pl-9"
          />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} className="input w-auto" aria-label="Filter by type">
          <option value="all">All roles</option>
          <option value="owner">Owner</option>
          <option value="admin">Administrators</option>
          <optgroup label="Employees">
            {types.map((t) => (
              <option key={t} value={`type:${t}`}>{t}</option>
            ))}
          </optgroup>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-auto" aria-label="Filter by status">
          <option value="all">Any status</option>
          <option value="active">Active ({statusCount("active")})</option>
          <option value="sleep">Sleep ({statusCount("sleep")})</option>
          <option value="passive">Passive ({statusCount("passive")})</option>
          <option value="disabled">Disabled ({statusCount("disabled")})</option>
        </select>
        <span className="ml-auto text-[13px] text-slate-500">
          {filtered.length} of {users.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title="No users found" description="Try a different search or filter." />
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Contacts</th>
                <th>Status</th>
                <th>Joined</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="cursor-pointer" onClick={() => router.push(`/users/${u.id}`)}>
                  <td>
                    <div className={`flex items-center gap-3 ${u.isActive ? "" : "opacity-60"}`}>
                      <Avatar name={u.nickname} status={u.isActive ? u.presence : undefined} />
                      <div className="min-w-0">
                        <Link
                          href={`/users/${u.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium text-slate-900 hover:text-brand-600"
                        >
                          {u.nickname}
                          {u.name && <span className="font-normal text-slate-500"> · {u.name}</span>}
                        </Link>
                        {u.id === currentUserId && <Badge className="ml-2">You</Badge>}
                        <div className="truncate text-[13px] text-slate-500">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <RoleBadge role={u.role} types={u.typeNames} title={u.title} />
                  </td>
                  <td>
                    <div className="flex flex-col gap-0.5 text-[13px] text-slate-600">
                      {u.telegram && (
                        <span className="flex items-center gap-1.5"><Send className="size-3.5 text-sky-500" />{u.telegram}</span>
                      )}
                      {u.whatsapp && (
                        <span className="flex items-center gap-1.5"><MessageCircle className="size-3.5 text-emerald-500" />{u.whatsapp}</span>
                      )}
                      {u.phone && (
                        <span className="flex items-center gap-1.5"><Phone className="size-3.5 text-slate-400" />{u.phone}</span>
                      )}
                      {!u.telegram && !u.whatsapp && !u.phone && <span className="text-slate-400">—</span>}
                    </div>
                  </td>
                  <td>
                    {u.isActive ? (
                      <div className="leading-tight whitespace-nowrap">
                        <PresenceLabel status={u.presence} className="text-sm font-medium text-slate-700" />
                        <div className="mt-0.5 text-xs text-slate-500">
                          {u.presence === "active"
                            ? "Working now"
                            : u.presence === "sleep"
                              ? `Idle ${u.presenceSince ?? ""}`
                              : u.presenceSince
                                ? `Last active ${u.presenceSince === "now" ? "just now" : `${u.presenceSince} ago`}`
                                : "No activity yet"}
                        </div>
                      </div>
                    ) : (
                      <Badge tone="gray" dot>Disabled</Badge>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-[13px] text-slate-500">
                    {new Date(u.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </td>
                  <td>
                    <ChevronRight className="size-4 text-slate-300" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
