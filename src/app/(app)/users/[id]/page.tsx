import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, Lock } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PERMISSION_GROUPS, PERMISSIONS } from "@/lib/permissions";
import { assignableRoles, canManageRole, canSetPermissions } from "@/lib/roles";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { RoleBadge } from "@/components/ui/role-badge";
import { UserForm } from "../user-form";
import { deleteUser, resetPassword, saveOverrides, setActive, setTitle, transferOwnership, updateUser } from "../actions";
import { OverridesForm, PasswordForm, StatusControls, TitleForm, TransferOwnershipForm } from "./manage-forms";

export default async function UserPage({ params, searchParams }: PageProps<"/users/[id]">) {
  const actor = await requirePermission("employees.manage");
  const { id } = await params;
  const { created } = await searchParams;

  const [user, types] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      include: { employeeTypes: { include: { permissions: true }, orderBy: { name: "asc" } }, permissionOverrides: true },
    }),
    prisma.employeeType.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!user) notFound();

  const isSelf = user.id === actor.id;
  const canEdit = canManageRole(actor.role, user.role);
  const groups = PERMISSION_GROUPS.map((g) => ({
    label: g.label,
    items: g.keys.map((key) => ({ key, label: PERMISSIONS[key] })),
  }));

  return (
    <>
      <Link href="/users" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" /> All users
      </Link>

      <div className="card mb-6 flex flex-wrap items-center gap-4 p-5">
        <Avatar name={user.nickname} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{user.nickname}</h1>
            <RoleBadge role={user.role} types={user.employeeTypes.map((t) => t.name)} title={user.title} />
            {user.isActive ? <Badge tone="green" dot>Active</Badge> : <Badge dot>Disabled</Badge>}
            {isSelf && <Badge>You</Badge>}
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            {user.name ? `${user.name} · ` : ""}
            {user.email}
          </p>
        </div>
        <p className="text-[13px] text-slate-400">
          Member since {user.createdAt.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </p>
      </div>

      {created && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CircleCheck className="size-4" /> User created successfully.
        </div>
      )}

      {!canEdit ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="card flex items-start gap-3 self-start p-5 text-sm text-slate-600">
          <Lock className="mt-0.5 size-4 shrink-0 text-slate-400" />
          <div>
            {user.role === "OWNER"
              ? isSelf
                ? "This is your owner account. Edit your details on the My account page. To hand over the owner role, open an administrator's page and use Transfer ownership."
                : "The owner account can't be edited by others."
              : "Only the owner can edit administrator accounts."}
            {isSelf && (
              <div className="mt-3">
                <Link href="/account" className="btn-secondary btn-sm">Go to My account</Link>
              </div>
            )}
          </div>
        </div>
        {actor.role === "OWNER" && isSelf && <TitleForm action={setTitle.bind(null, user.id)} title={user.title} isOwner />}
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            <UserForm
              action={updateUser.bind(null, user.id)}
              types={types}
              allowedRoles={assignableRoles(actor.role) as ("ADMIN" | "EMPLOYEE")[]}
              canManageTypes={canSetPermissions(actor.role)}
              initial={{
                email: user.email,
                nickname: user.nickname,
                name: user.name,
                role: user.role,
                employeeTypeIds: user.employeeTypes.map((t) => t.id),
                telegram: user.telegram,
                whatsapp: user.whatsapp,
                phone: user.phone,
                otherContacts: user.otherContacts,
              }}
            />
            {user.role === "EMPLOYEE" && canSetPermissions(actor.role) && (
              <OverridesForm
                action={saveOverrides.bind(null, user.id)}
                groups={groups}
                typePermissions={[...new Set(user.employeeTypes.flatMap((t) => t.permissions.map((p) => p.permission)))]}
                overrides={Object.fromEntries(user.permissionOverrides.map((o) => [o.permission, o.granted]))}
              />
            )}
          </div>
          <div className="space-y-6">
            {actor.role === "OWNER" && user.role === "ADMIN" && (
              <TitleForm action={setTitle.bind(null, user.id)} title={user.title} isOwner={false} />
            )}
            <PasswordForm action={resetPassword.bind(null, user.id)} />
            {!isSelf && (
              <StatusControls
                isActive={user.isActive}
                onSetActive={setActive.bind(null, user.id)}
                onDelete={deleteUser.bind(null, user.id)}
              />
            )}
            {actor.role === "OWNER" && user.role === "ADMIN" && user.isActive && (
              <TransferOwnershipForm action={transferOwnership.bind(null, user.id)} email={user.email} nickname={user.nickname} />
            )}
          </div>
        </div>
      )}
    </>
  );
}
