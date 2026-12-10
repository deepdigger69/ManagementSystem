import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, IdCard, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PERMISSION_GROUPS, PERMISSIONS } from "@/lib/permissions";
import { assignableRoles, canManageRole, canSetPermissions } from "@/lib/roles";
import { IconTile } from "@/components/ui/icon-tile";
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
      <Link href="/users" className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/70 px-3 py-1 text-sm font-medium text-slate-600 backdrop-blur transition hover:text-slate-900">
        <ArrowLeft className="size-4" /> All users
      </Link>

      <section className="relative isolate mb-8 overflow-hidden rounded-[28px] bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-700 px-6 py-7 text-white shadow-[0_24px_60px_-20px_rgb(13_80_90/0.5)] sm:px-9">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-25 [mask-image:linear-gradient(to_right,black,transparent_70%)]"
          style={{ backgroundImage: "radial-gradient(rgb(255 255 255 / 0.55) 1px, transparent 1px)", backgroundSize: "18px 18px" }}
          aria-hidden
        />
        <div className="pointer-events-none absolute -top-24 right-10 -z-10 size-96 rounded-full border-[28px] border-white/[0.07]" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <span className="rounded-full bg-white/20 p-1.5 ring-1 ring-white/40 backdrop-blur">
            <Avatar name={user.nickname} size="lg" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-extrabold tracking-tight">{user.nickname}</h1>
              <RoleBadge role={user.role} types={user.employeeTypes.map((t) => t.name)} title={user.title} />
              {user.isActive ? <Badge tone="green" dot>Active</Badge> : <Badge dot>Disabled</Badge>}
              {isSelf && <Badge>You</Badge>}
            </div>
            <p className="mt-1 text-sm text-white/85">
              {user.name ? `${user.name} · ` : ""}
              {user.email}
            </p>
            <p className="mt-1 text-[13px] text-white/70">
              Member since {user.createdAt.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </p>
          </div>
          <div className="relative hidden h-32 w-56 md:block" aria-hidden>
            <span className="absolute top-1/2 left-1/2 size-32 -translate-1/2 rounded-full bg-emerald-200/50 blur-3xl" />
            <span className="absolute right-12 bottom-0 animate-float">
              <IconTile icon={IdCard} size="2xl" variant="glass" />
            </span>
            <span className="absolute top-0 left-2 animate-float-slow [animation-delay:-2s]">
              <IconTile icon={KeyRound} size="md" variant="glass" className="-rotate-6" />
            </span>
            <span className="absolute top-2 right-0 animate-float [animation-delay:-3s]">
              <IconTile icon={ShieldCheck} size="sm" variant="glass" className="rotate-6" />
            </span>
          </div>
        </div>
      </section>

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
