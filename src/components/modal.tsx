"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/**
 * Centered dialog using the native <dialog> element (Esc and backdrop click close it).
 * Children render edge to edge: use <ModalBody> and <ModalFooter> for padding.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // click on backdrop
      }}
      className={`m-auto max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-slate-200 p-0 shadow-2xl shadow-slate-900/20 backdrop:bg-slate-950/50 backdrop:backdrop-blur-[2px] ${
        wide ? "max-w-3xl" : "max-w-lg"
      }`}
    >
      {open && (
        <div className="flex max-h-[calc(100vh-2rem)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{title}</h2>
              {description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}
            </div>
            <button type="button" onClick={onClose} className="btn-icon -mr-2" aria-label="Close">
              <X />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function ModalBody({ children }: { children: React.ReactNode }) {
  return <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>;
}

export function ModalFooter({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4">{children}</div>;
}
