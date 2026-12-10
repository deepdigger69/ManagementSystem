import Link from "next/link";
import { ArrowLeft, ShieldX } from "lucide-react";

export default function Forbidden() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <span className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-red-100">
        <ShieldX className="size-6" />
      </span>
      <p className="text-sm font-semibold text-red-600">403</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Access restricted</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">
        You don&apos;t have permission to view this page. Contact an administrator if you need access.
      </p>
      <Link href="/" className="btn-secondary mt-6">
        <ArrowLeft /> Back to dashboard
      </Link>
    </div>
  );
}
