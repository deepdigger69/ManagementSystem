import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/role-badge";
import { AccountForm, ChangePasswordForm } from "./account-forms";
import { changeMyPassword, updateMyAccount } from "./actions";

export default async function AccountPage() {
  const me = await requireUser();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });

  return (
    <>
      <PageHeader title="My account" description="Manage your personal details and password." />
      <div className="card mb-6 flex flex-wrap items-center gap-4 p-5">
        <Avatar name={user.nickname} size="lg" />
        <div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold">{user.nickname}</span>
            <RoleBadge role={me.role} types={me.typeNames} title={me.title} />
          </div>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <AccountForm
          action={updateMyAccount}
          email={user.email}
          initial={{
            nickname: user.nickname,
            name: user.name,
            telegram: user.telegram,
            whatsapp: user.whatsapp,
            phone: user.phone,
            otherContacts: user.otherContacts,
          }}
        />
        <ChangePasswordForm action={changeMyPassword} />
      </div>
    </>
  );
}
