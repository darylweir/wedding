"use client";

import Link from "next/link";
import { useMemo } from "react";
import { computeCatering, type Diner, type GuestForCatering } from "@/lib/catering";
import { describeDietary, DIETARY_LABELS } from "@/lib/dietary";

function describeDiner(diner: Diner) {
  if (!diner.needsMeal) return "No meal needed";
  const needs = describeDietary(diner.requirements, diner.notes);
  if (diner.answered) return needs;
  return needs ? `${needs} (not all questions answered)` : "Not asked yet";
}

function Total({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-white/10 bg-[#0f1724] px-3 py-2">
      <dt className="text-xs text-white/70">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums text-white">{value}</dd>
    </div>
  );
}

export default function AdminCatering({ guests }: { guests: GuestForCatering[] }) {
  const catering = useMemo(() => computeCatering(guests), [guests]);
  const listed = catering.diners.flatMap((diner) => {
    const description = describeDiner(diner);
    return description ? [{ ...diner, description }] : [];
  });

  return (
    <section className="rounded-xl border border-white/20 bg-white/10 p-6">
      <h2 className="mb-1 text-xl font-semibold text-white">Catering</h2>
      <p className="mb-4 text-sm text-white/70">
        Everyone who has accepted. Vegans aren&apos;t also counted as vegetarian.
      </p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Total label="Adult meals" value={catering.adultMeals} />
        <Total label="Child meals" value={catering.childMeals} />
        {catering.requirementCounts.map(({ requirement, count }) => (
          <Total key={requirement} label={DIETARY_LABELS[requirement]} value={count} />
        ))}
        <Total label="Allergies or other" value={catering.notesCount} />
        <Total label="Not asked yet" value={catering.unansweredCount} />
      </dl>

      {listed.length > 0 ? (
        <ul className="mt-4 divide-y divide-white/10 text-sm">
          {listed.map((diner) => (
            <li key={diner.key} className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-4">
              <Link
                href={`/admin/rsvps/${diner.rsvpId}`}
                className="text-white underline underline-offset-2 sm:w-1/3"
              >
                {diner.name}
                {diner.age === null ? "" : ` (age ${diner.age})`}
              </Link>
              <span className="min-w-0 break-words text-white/80 sm:flex-1">
                {diner.description}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {catering.diners.length > listed.length ? (
        <p className="mt-3 text-sm text-white/70">
          {listed.length > 0 ? "Everyone else has" : "Everyone so far has"} no dietary requirements.
        </p>
      ) : null}
    </section>
  );
}
