"use client";

import { useMemo } from "react";
import {
  computeGuestSummary,
  type GuestForSummary,
  type StatusCounts,
} from "@/lib/rsvp-summary";

type AdminGuestSummaryProps = {
  guests: GuestForSummary[];
};

function CountCell({ value }: { value: number }) {
  return <td className="px-3 py-2 text-right tabular-nums text-white">{value}</td>;
}

function SummaryRow({
  label,
  counts,
  emphasize,
}: {
  label: string;
  counts: StatusCounts;
  emphasize?: boolean;
}) {
  const cellClass = emphasize ? "font-semibold text-white" : "text-white/90";

  return (
    <tr className={emphasize ? "border-t border-white/20" : "border-t border-white/10"}>
      <th scope="row" className={`px-3 py-2 text-left ${cellClass}`}>
        {label}
      </th>
      <CountCell value={counts.invited} />
      <CountCell value={counts.accepted} />
      <CountCell value={counts.declined} />
      <CountCell value={counts.pending} />
    </tr>
  );
}

export default function AdminGuestSummary({ guests }: AdminGuestSummaryProps) {
  const summary = useMemo(() => computeGuestSummary(guests), [guests]);

  return (
    <section className="rounded-xl border border-white/20 bg-white/10 p-6">
      <h2 className="mb-1 text-xl font-semibold text-white">Guest summary</h2>
      <p className="mb-4 text-sm text-white/70">
        Headcounts by response. Named children count toward both invited and accepted.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[20rem] text-sm">
          <thead>
            <tr className="text-white/70">
              <th scope="col" className="px-3 py-2 text-left font-medium">
                Guests
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Invited
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Accepted
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Declined
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Pending
              </th>
            </tr>
          </thead>
          <tbody>
            <SummaryRow label="Adults" counts={summary.adults} />
            <SummaryRow label="Children" counts={summary.children} />
            <SummaryRow label="Total" counts={summary.totals} emphasize />
          </tbody>
        </table>
      </div>
    </section>
  );
}
