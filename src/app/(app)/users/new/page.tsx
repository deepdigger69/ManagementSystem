import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assignableRoles, canSetPermissions } from "@/lib/roles";
import { PageHeader } from "@/components/page-header";
import { UserForm } from "../user-form";
import { createUser } from "../actions";

export default async function NewUserPage() {
  const actor = await requirePermission("employees.manage");
  const types = await prisma.employeeType.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <div className="max-w-4xl">
      <Link href="/users" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" /> All users
      </Link>
      <PageHeader title="Add user" description="Create an account and share the sign-in details with the person." />
      <UserForm
        action={createUser}
        types={types}
        allowedRoles={assignableRoles(actor.role) as ("ADMIN" | "EMPLOYEE")[]}
        canManageTypes={canSetPermissions(actor.role)}
        isNew
      />
    </div>
  );
}
