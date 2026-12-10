import { requireOwner } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PERMISSION_GROUPS, PERMISSIONS, WORK_PERMISSIONS } from "@/lib/permissions";
import { Crown } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { createType, deleteType, renameType, saveMatrix } from "./actions";
import { CreateTypeForm, MatrixForm, TypeItem } from "./permission-forms";

export default async function PermissionsPage() {
  await requireOwner();

  const [rawTypes, adminPerms, adminCount] = await Promise.all([
    prisma.employeeType.findMany({
      orderBy: { name: "asc" },
      include: { permissions: true, _count: { select: { users: true } } },
    }),
    prisma.rolePermission.findMany({ where: { role: "ADMIN" } }),
    prisma.user.count({ where: { role: "ADMIN" } }),
  ]);

  const types = rawTypes.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    userCount: t._count.users,
    permissions: t.permissions.map((p) => p.permission),
  }));
  const groups = PERMISSION_GROUPS.map((g) => ({
    label: g.label,
    items: g.keys.map((key) => ({ key, label: PERMISSIONS[key] })),
  }));
  return (
    <>
      <PageHeader
        title="Permissions"
        description="Only the owner can change permissions: what administrators and each employee type can do."
      />
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50/60 px-4 py-3 text-[13px] text-violet-900" data-owner-note>
        <Crown className="mt-0.5 size-4 shrink-0 text-violet-600" />
        <p>
          You (owner) always have every permission. Only you can change permissions, approve sign-ups, set admin titles,
          create or change administrators, and choose which bidders use each profile (in Profiles).
        </p>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <MatrixForm
          key={types.map((t) => t.id + t.permissions.join()).join() + adminPerms.map((p) => p.permission).join()}
          action={saveMatrix}
          types={types}
          groups={groups}
          admin={{ permissions: adminPerms.map((p) => p.permission), count: adminCount, work: WORK_PERMISSIONS }}
        />
        <div className="card self-start">
          <div className="card-header">
            <div>
              <h2 className="card-title">Employee types</h2>
              <p className="card-description">
                Bidder, Caller and your own custom types.
              </p>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {types.map((t) => (
              <TypeItem
                key={t.id}
                type={t}
                renameAction={renameType.bind(null, t.id)}
                onDelete={deleteType.bind(null, t.id)}
              />
            ))}
          </ul>
          <CreateTypeForm action={createType} />
        </div>
      </div>
    </>
  );
}
