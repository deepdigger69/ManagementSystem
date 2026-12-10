"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, CalendarPlus, ExternalLink, Loader2 } from "lucide-react";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { getBidInterviews, type BidInterview } from "./actions";
import type { BidRow } from "./types";
import { RoundTag } from "@/components/round-tag";

export function BidInterviewsDialog({
  bid,
  onClose,
  onScheduleAnother,
}: {
  bid: BidRow;
  onClose: () => void;
  onScheduleAnother?: () => void;
}) {
  const [items, setItems] = useState<BidInterview[] | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let alive = true;
    getBidInterviews(bid.id).then((res) => {
      if (!alive) return;
      if (res.ok) setItems(res.data);
      else setError(res.error);
    });
    return () => {
      alive = false;
    };
  }, [bid.id]);

  return (
    <Modal open onClose={onClose} title="Interviews" description={bid.companyName}>
      <ModalBody>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!items && !error && (
          <div className="flex justify-center py-6 text-slate-400">
            <Loader2 className="size-5 animate-spin" />
          </div>
        )}
        {items?.length === 0 && <p className="text-sm text-slate-500">No interviews you can see for this bid.</p>}
        {items && items.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {items.map((i) => {
              const at = i.scheduledAt ? new Date(i.scheduledAt) : null;
              return (
                <li key={i.id} className="flex items-center gap-3 px-4 py-3">
                  <RoundTag type={i.type} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900">
                      {at
                        ? at.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
                        : "Not booked yet"}
                      <span className="font-normal text-slate-500"> · {i.durationMinutes} min</span>
                    </div>
                    <div className="text-[13px] text-slate-500">
                      Caller: {i.ownerName ?? "open, waiting for a caller"}{i.recruiterName ? ` · with ${i.recruiterName}` : ""}
                    </div>
                  </div>
                  <Link href={`/interviews?open=${i.id}`} className="btn-icon" title="Open in calendar">
                    <CalendarDays />
                  </Link>
                  {i.meetingUrl && (
                    <a href={i.meetingUrl} target="_blank" rel="noreferrer" className="btn-icon" title="Open meeting link">
                      <ExternalLink />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-slate-500">Open an interview in the calendar to edit it or record the result.</p>
      </ModalBody>
      <ModalFooter>
        <button className="btn-secondary" onClick={onClose}>Close</button>
        {onScheduleAnother && (
          <button className="btn-primary" onClick={onScheduleAnother}>
            <CalendarPlus /> Schedule another
          </button>
        )}
      </ModalFooter>
    </Modal>
  );
}
