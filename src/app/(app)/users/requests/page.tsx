import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOwner } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { SignupRequests, type SignupRow } from "./signup-requests";

export default async function SignupRequestsPage() {
  await requireOwner();
  const [requests, types] = await Promise.all([
    prisma.signupRequest.findMany({
      orderBy: { createdAt: "desc" },
      include: { employeeTypes: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
    }),
    prisma.employeeType.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const rows: SignupRow[] = requests.map((r) => ({
    id: r.id,
    email: r.email,
    nickname: r.nickname,
    name: r.name,
    role: r.role === "ADMIN" ? "ADMIN" : "EMPLOYEE",
    types: r.employeeTypes,
    telegram: r.telegram,
    whatsapp: r.whatsapp,
    phone: r.phone,
    message: r.message,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
  }));

  return (
    <div className="max-w-5xl">
      <Link href="/users" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" /> All users
      </Link>
      <PageHeader
        title="Sign-up requests"
        description="People who signed up and are waiting for you. Once you approve, they can sign in with the password they chose."
      />
      <SignupRequests rows={rows} types={types} />
    </div>
  );
}
