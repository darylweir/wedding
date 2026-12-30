import type { RoomNights } from "@/lib/rsvp-types";

const NIGHTS = [
  { field: "wantsFridayNight", day: "Friday" },
  { field: "wantsSaturdayNight", day: "Saturday" },
  { field: "wantsSundayNight", day: "Sunday" },
] as const;

type NightLabels = {
  wholeWeekend: string;
  /** Used when the room was accepted but no nights are stored. */
  unspecified: string;
  night: (day: string) => string;
};

const SHORT_LABELS: NightLabels = {
  wholeWeekend: "whole weekend",
  unspecified: "accepted",
  night: (day) => day.slice(0, 3),
};

export function wantsWholeWeekend(nights: RoomNights) {
  return NIGHTS.every(({ field }) => nights[field]);
}

/** Describe the nights a guest chose. Defaults to a compact form for admin lists. */
export function formatNights(nights: RoomNights, labels: Partial<NightLabels> = {}) {
  const { wholeWeekend, unspecified, night } = { ...SHORT_LABELS, ...labels };
  if (wantsWholeWeekend(nights)) return wholeWeekend;

  return (
    NIGHTS.filter(({ field }) => nights[field])
      .map(({ day }) => night(day))
      .join(", ") || unspecified
  );
}
