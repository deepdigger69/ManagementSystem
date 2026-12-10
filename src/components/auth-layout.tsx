import { BarChart3, CalendarClock, ShieldCheck } from "lucide-react";

const FEATURES = [
  { icon: BarChart3, title: "Track every bid", text: "One shared sheet for the whole team, with live statistics." },
  { icon: CalendarClock, title: "Never miss an interview", text: "Calendar with reminders one day and one hour before." },
  { icon: ShieldCheck, title: "Role-based access", text: "Each person sees exactly what they are allowed to." },
];

/** Two-column page for sign in and sign up: brand panel on the left, the form on the right. */
export function AuthLayout({
  title,
  description,
  footer,
  wide,
  children,
}: {
  title: string;
  description: string;
  footer?: React.ReactNode;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-sidebar p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -top-40 -left-40 size-[520px] rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 -bottom-48 size-[480px] rounded-full bg-violet-600/25 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-lg font-bold shadow-lg shadow-brand-600/40">
            M
          </span>
          <span className="text-lg font-semibold">Management</span>
        </div>

        <div className="relative mt-auto max-w-md">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Your team&apos;s pipeline,
            <br />
            <span className="bg-gradient-to-r from-brand-200 to-violet-300 bg-clip-text text-transparent">in one place.</span>
          </h2>
          <p className="mt-4 text-slate-400">Bids, interviews, plans and results, organised for the whole team.</p>

          <ul className="mt-10 space-y-5">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                  <Icon className="size-5 text-brand-200" />
                </span>
                <div>
                  <div className="text-sm font-medium">{title}</div>
                  <div className="text-sm text-slate-400">{text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative mt-auto pt-12 text-xs text-slate-500">© {new Date().getFullYear()} Management System</p>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center bg-white px-6 py-12">
        <div className={`w-full ${wide ? "max-w-lg" : "max-w-sm"}`}>
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-violet-600 font-bold text-white">
              M
            </span>
            <span className="font-semibold">Management</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 mb-8 text-sm text-slate-500">{description}</p>
          {children}
          {footer && <div className="mt-8 text-center text-[13px] text-slate-500">{footer}</div>}
        </div>
      </section>
    </main>
  );
}
