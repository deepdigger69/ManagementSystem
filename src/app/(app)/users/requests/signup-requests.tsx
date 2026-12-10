"use client";

import { useState, useTransition } from "react";
import { Check, Inbox, Loader2, MessageCircle, Phone, Send, Trash2, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { LocalTime } from "@/components/local-time";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { FormMessage } from "@/components/form-message";
import { ROLE_INFO } from "@/lib/roles";
import { approveSignup, deleteSignup, rejectSignup } from "./actions";

export type SignupRow = {
  id: string;
  email: string;
  nickname: string;
  name: string | null;
  role: "ADMIN" | "EMPLOYEE";
  types: { id: string; name: string }[];
  telegram: string | null;
  whatsapp: string | null;
  phone: string | null;
  message: string | null;
  status: "PENDING" | "REJECTED";
  createdAt: string;
  decidedAt: string | null;
};

type Type = { id: string; name: string };
const WHEN: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };

export function SignupRequests({ rows, types }: { rows: SignupRow[]; types: Type[] }) {
  const pending = rows.filter((r) => r.status === "PENDING");
  const declined = rows.filter((r) => r.status === "REJECTED");
  const [approving, setApproving] = useState<SignupRow | null>(null);

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Waiting for approval <span className="ml-1 text-slate-400 tabular-nums">{pending.length}</span>
        </h2>
        {pending.length === 0 ? (
          <div className="card">
            <EmptyState icon={Inbox} title="No requests waiting" description="When someone signs up, they show up here and you get a notification." />
          </div>
        ) : (
          <ul className="space-y-3">
            {pending.map((r) => (
              <RequestCard key={r.id} row={r} onApprove={() => setApproving(r)} />
            ))}
          </ul>
        )}
      </section>

      {declined.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Declined <span className="ml-1 text-slate-400 tabular-nums">{declined.length}</span>
          </h2>
          <p className="-mt-2 mb-3 text-[13px] text-slate-500">They can&apos;t sign in. If they sign up again, the request comes back to the list above.</p>
          <ul className="space-y-3">
            {declined.map((r) => (
              <RequestCard key={r.id} row={r} onApprove={() => setApproving(r)} />
            ))}
          </ul>
        </section>
      )}

      {approving && <ApproveDialog row={approving} types={types} onClose={() => setApproving(null)} />}
    </div>
  );
}

function RequestCard({ row, onApprove }: { row: SignupRow; onApprove: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const declined = row.status === "REJECTED";
  const contacts = [
    row.telegram && { icon: Send, text: row.telegram },
    row.whatsapp && { icon: MessageCircle, text: row.whatsapp },
    row.phone && { icon: Phone, text: row.phone },
  ].filter(Boolean) as { icon: typeof Send; text: string }[];

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(undefined);
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <li className={`card flex flex-wrap items-start gap-4 px-5 py-4 ${declined ? "opacity-75" : ""}`} data-request={row.email}>
      <Avatar name={row.nickname} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-slate-900">{row.nickname}</span>
          {row.name && <span className="text-sm text-slate-500">{row.name}</span>}
          {row.role === "ADMIN" ? (
            <Badge tone="violet">Administrator</Badge>
          ) : (
            row.types.map((t) => (
              <Badge key={t.id} tone="blue">
                {t.name}
              </Badge>
            ))
          )}
        </div>
        <div className="mt-0.5 text-sm text-slate-600">{row.email}</div>
        {contacts.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-500">
            {contacts.map(({ icon: Icon, text }) => (
              <span key={text} className="inline-flex items-center gap-1.5">
                <Icon className="size-3.5" /> {text}
              </span>
            ))}
          </div>
        )}
        {row.message && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[13px] whitespace-pre-line text-slate-700">{row.message}</p>}
        <div className="mt-2 text-xs text-slate-400">
          Signed up <LocalTime iso={row.createdAt} options={WHEN} />
          {declined && row.decidedAt && (
            <>
              {" · "}declined <LocalTime iso={row.decidedAt} options={WHEN} />
            </>
          )}
        </div>
        {error && (
          <div className="mt-2">
            <FormMessage state={{ error }} />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        {pending && <Loader2 className="size-4 animate-spin text-slate-400" />}
        {declined ? (
          <button
            className="btn-secondary btn-sm"
            disabled={pending}
            onClick={() => confirm(`Delete ${row.nickname}'s request?`) && run(() => deleteSignup(row.id))}
          >
            <Trash2 /> Delete
          </button>
        ) : (
          <button
            className="btn-secondary btn-sm"
            disabled={pending}
            onClick={() => confirm(`Decline ${row.nickname}'s request? They won't be able to sign in.`) && run(() => rejectSignup(row.id))}
          >
            <X /> Decline
          </button>
        )}
        <button className="btn-primary btn-sm" disabled={pending} onClick={onApprove}>
          <Check /> Approve
        </button>
      </div>
    </li>
  );
}

/** The owner confirms (or changes) the role and types before the account is created. */
function ApproveDialog({ row, types, onClose }: { row: SignupRow; types: Type[]; onClose: () => void }) {
  const [role, setRole] = useState(row.role);
  const [typeIds, setTypeIds] = useState(row.types.map((t) => t.id));
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function save() {
    setError(undefined);
    start(async () => {
      const res = await approveSignup({ id: row.id, role, typeIds });
      if (res.ok) onClose();
      else setError(res.error);
    });
  }

  return (
    <Modal open onClose={onClose} title={`Approve ${row.nickname}`} description={row.email}>
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <ModalBody>
          <div>
            <span className="label">Role</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["EMPLOYEE", "ADMIN"] as const).map((r) => (
                <label
                  key={r}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition ${
                    role === r ? "border-brand-500 bg-brand-50/50 ring-4 ring-brand-500/10" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <input type="radio" name="approve-role" checked={role === r} onChange={() => setRole(r)} className="mt-0.5 accent-brand-600" />
                  <span>
                    <span className="block text-sm font-medium">{ROLE_INFO[r].label}</span>
                    <span className="block text-xs text-slate-500">{ROLE_INFO[r].description}</span>
                  </span>
                </label>
              ))}
            </div>
            {role !== row.role && <p className="hint">They asked to be {ROLE_INFO[row.role].label.toLowerCase()}.</p>}
          </div>
          {role === "EMPLOYEE" && (
            <div>
              <span className="label">What does this person do?</span>
              <div className="flex flex-wrap gap-2">
                {types.map((t) => (
                  <label
                    key={t.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium transition hover:border-slate-300 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50/50"
                  >
                    <input
                      type="checkbox"
                      checked={typeIds.includes(t.id)}
                      onChange={(e) => setTypeIds((ids) => (e.target.checked ? [...ids, t.id] : ids.filter((x) => x !== t.id)))}
                      className="size-4 rounded border-slate-300 accent-brand-600"
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <div className="mr-auto">
            <FormMessage state={error ? { error } : undefined} />
          </div>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Approve and create account
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
