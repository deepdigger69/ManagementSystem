import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { AuthLayout } from "@/components/auth-layout";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  await connection(); // types come from the database: render on each request
  const types = await prisma.employeeType.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <AuthLayout
      wide
      title="Create an account"
      description="Send a request to join. You can sign in once the owner approves it."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <SignupForm types={types} />
    </AuthLayout>
  );
}
