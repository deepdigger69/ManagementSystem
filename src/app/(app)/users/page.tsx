import Link from "next/link";
import { ChevronRight, Inbox, UserPlus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { roleOrder } from "@/lib/roles";
import { PageHeader } from "@/components/page-header";
import { UsersTable } from "./users-table";

export default async function UsersPage() {
  const actor = await requirePermission("employees.manage");
  const [rawUsers, types, pendingSignups] = await Promise.all([
    prisma.user.findMany({ include: { employeeTypes: { select: { name: true }, orderBy: { name: "asc" } } } }),
    prisma.employeeType.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
    actor.role === "OWNER" ? prisma.signupRequest.count({ where: { status: "PENDING" } }) : 0,
  ]);
  const users = rawUsers.sort(
    (a, b) =>
      Number(b.isActive) - Number(a.isActive) ||
      roleOrder(a.role) - roleOrder(b.role) ||
      a.nickname.localeCompare(b.nickname),
  );

  const count = (pred: (u: (typeof users)[number]) => boolean) => users.filter(pred).length;
  const summary = [
    { label: "Owner", value: count((u) => u.role === "OWNER") },
    { label: "Administrators", value: count((u) => u.role === "ADMIN") },
    { label: "Employees", value: count((u) => u.role === "EMPLOYEE") },
    { label: "Disabled", value: count((u) => !u.isActive) },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        description="Owner, administrators and employees who can sign in."
        actions={
          <>
            {actor.role === "OWNER" && (
              <Link href="/users/requests" className="btn-secondary">
                <Inbox /> Sign-up requests
              </Link>
            )}
            <Link href="/users/new" className="btn-primary">
              <UserPlus /> Add user
            </Link>
          </>
        }
      />
      {pendingSignups > 0 && (
        <Link
          href="/users/requests"
          className="mb-6 flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/60 px-5 py-3.5 text-sm transition hover:border-brand-300"
        >
          <Inbox className="size-5 text-brand-600" />
          <span className="flex-1">
            <span className="font-medium text-slate-900">
              {pendingSignups} sign-up request{pendingSignups > 1 ? "s" : ""} waiting for your approval
            </span>
            <span className="text-slate-500"> · they can sign in once you approve</span>
          </span>
          <span className="inline-flex items-center gap-0.5 font-medium text-brand-700">
            Review <ChevronRight className="size-4" />
          </span>
        </Link>
      )}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {summary.map((s) => (
          <div key={s.label} className="card px-5 py-4">
            <div className="text-[13px] text-slate-500">{s.label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{s.value}</div>
          </div>
        ))}
      </div>
      <UsersTable
        currentUserId={actor.id}
        types={types.map((t) => t.name)}
        users={users.map((u) => ({
          id: u.id,
          nickname: u.nickname,
          name: u.name,
          email: u.email,
          role: u.role,
          typeNames: u.employeeTypes.map((t) => t.name),
          title: u.title,
          telegram: u.telegram,
          whatsapp: u.whatsapp,
          phone: u.phone,
          isActive: u.isActive,
          createdAt: u.createdAt.toISOString(),
        }))}
      />
    </>
  );
}
