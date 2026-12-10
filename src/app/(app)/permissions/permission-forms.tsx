"use client";

import { useFormAction } from "@/lib/use-form-action";
import { useState, useTransition } from "react";
import { Loader2, Pencil, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import type { FormState } from "@/lib/form";
import { FormMessage } from "@/components/form-message";
import { Toggle } from "@/components/ui/toggle";
import { EmptyState } from "@/components/ui/empty-state";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;
type TypeRow = { id: string; name: string; description: string | null; userCount: number; permissions: string[] };
type Group = { label: string; items: { key: string; label: string }[] };
/** The Administrators column: what every administrator may do. Work permissions don't apply to them. */
type AdminColumn = { permissions: string[]; count: number; work: string[] };

export function MatrixForm({ action, types, groups, admin }: { action: Action; types: TypeRow[]; groups: Group[]; admin: AdminColumn }) {
  const [state, formAction, pending] = useFormAction(action);

  if (types.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={ShieldCheck} title="No employee types" description="Create an employee type to assign permissions." />
      </div>
    );
  }

  return (
    <form onSubmit={formAction} className="card overflow-hidden">
      <div className="card-header">
        <div>
          <h2 className="card-title">Permission matrix</h2>
          <p className="card-description">What administrators and each employee type can do. You (owner) always have everything.</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Permission</th>
              <th className="!text-center" data-col="admin">
                Administrators
                <div className="text-[11px] font-normal tracking-normal text-slate-400 normal-case">{admin.count} {admin.count === 1 ? "person" : "people"}</div>
              </th>
              {types.map((t) => (
                <th key={t.id} className="!text-center">{t.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <GroupRows key={g.label} group={g} types={types} admin={admin} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-end gap-4 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
        <FormMessage state={state} />
        <button className="btn-primary" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Save changes
        </button>
      </div>
    </form>
  );
}

function GroupRows({ group, types, admin }: { group: Group; types: TypeRow[]; admin: AdminColumn }) {
  return (
    <>
      <tr className="hover:!bg-transparent">
        <td colSpan={types.length + 2} className="!bg-slate-50/50 !py-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          {group.label}
        </td>
      </tr>
      {group.items.map((p) => (
        <tr key={p.key}>
          <td className="text-slate-700">{p.label}</td>
          <td className="bg-brand-50/30 text-center">
            {admin.work.includes(p.key) ? (
              <span className="text-xs text-slate-400" title="Administrators manage: they don't bid or take interviews">—</span>
            ) : (
              <Toggle name={`ADMIN|${p.key}`} defaultChecked={admin.permissions.includes(p.key)} label={`Administrators: ${p.label}`} />
            )}
          </td>
          {types.map((t) => (
            <td key={t.id} className="text-center">
              <Toggle name={`${t.id}|${p.key}`} defaultChecked={t.permissions.includes(p.key)} label={`${t.name}: ${p.label}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function CreateTypeForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useFormAction(action, { resetOnSuccess: true });
  return (
    <form onSubmit={formAction} className="space-y-3 border-t border-slate-100 p-5">
      <p className="text-sm font-medium text-slate-900">New type</p>
      <input name="name" required placeholder="Name, e.g. Recruiter" className="input" />
      <input name="description" placeholder="Short description (optional)" className="input" />
      <button className="btn-secondary w-full" disabled={pending}>
        <Plus /> Add type
      </button>
      <FormMessage state={state} />
    </form>
  );
}

export function TypeItem({
  type,
  renameAction,
  onDelete,
}: {
  type: TypeRow;
  renameAction: Action;
  onDelete: () => Promise<FormState>;
}) {
  const [editing, setEditing] = useState(false);
  const [state, formAction, pending] = useFormAction(renameAction);
  const [deleteState, setDeleteState] = useState<FormState>();
  const [deleting, start] = useTransition();

  return (
    <li className="px-5 py-3.5">
      {editing ? (
        <form onSubmit={formAction} className="space-y-2">
          <input name="name" required defaultValue={type.name} className="input" />
          <input name="description" defaultValue={type.description ?? ""} placeholder="Description" className="input" />
          <div className="flex items-center gap-2">
            <button className="btn-primary btn-sm" disabled={pending}>Save</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
          </div>
          <FormMessage state={state} />
        </form>
      ) : (
        <div className="group flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <Users className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-slate-900">{type.name}</div>
            <div className="truncate text-[13px] text-slate-500">
              {type.userCount} {type.userCount === 1 ? "member" : "members"}
              {type.description ? ` · ${type.description}` : ""}
            </div>
          </div>
          <div className="flex shrink-0 opacity-60 transition group-hover:opacity-100">
            <button className="btn-icon" onClick={() => setEditing(true)} aria-label={`Edit ${type.name}`} title="Edit">
              <Pencil />
            </button>
            <button
              className="btn-icon hover:!bg-red-50 hover:!text-red-600"
              disabled={deleting}
              aria-label={`Delete ${type.name}`}
              title="Delete"
              onClick={() => {
                if (confirm(`Delete type "${type.name}"?`)) start(async () => setDeleteState(await onDelete()));
              }}
            >
              <Trash2 />
            </button>
          </div>
        </div>
      )}
      <FormMessage state={deleteState} />
    </li>
  );
}
