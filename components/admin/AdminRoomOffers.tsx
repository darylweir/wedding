"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { guestDisplayName } from "@/lib/guest-name";
import { formatNights } from "@/lib/room-nights";
import type { AdminRoomOffer, AssignedRoomGuest } from "@/lib/rsvp-types";

type OfferGroup = "accepted" | "pending" | "declined" | "unassigned";
type ViewMode = "cards" | "table";

type AdminRoomOffersProps = {
  initialRooms: AdminRoomOffer[];
};

type TableRow = {
  room: AdminRoomOffer;
  group: OfferGroup;
  guests: Array<{
    id: string;
    name: string;
    username: string;
    detail: string;
  }>;
};

function classifyRoom(room: AdminRoomOffer): OfferGroup {
  const hasAccepted = room.assignedGuests.some(
    (guest) => guest.roomOfferStatus === "ACCEPTED",
  );
  if (hasAccepted) return "accepted";

  const hasPending = room.assignedGuests.some(
    (guest) => guest.roomOfferStatus === "OFFERED",
  );
  if (hasPending) return "pending";

  const hasActiveDecline = room.declinedByGuests.some(
    (guest) => guest.roomOfferStatus === "REJECTED",
  );
  if (hasActiveDecline) return "declined";

  return "unassigned";
}

function assignedStatusLabel(guest: AssignedRoomGuest) {
  if (guest.roomOfferStatus === "ACCEPTED") {
    return `Accepted (${formatNights(guest)})`;
  }
  if (guest.roomOfferStatus === "OFFERED") {
    return "Pending response";
  }
  return guest.roomOfferStatus;
}

function declinedGuestsForGroup(room: AdminRoomOffer, group: OfferGroup) {
  if (group === "declined") {
    return room.declinedByGuests.filter(
      (guest) => guest.roomOfferStatus === "REJECTED",
    );
  }
  return room.declinedByGuests;
}

function buildTableRows(rooms: AdminRoomOffer[]): TableRow[] {
  return [...rooms]
    .map((room) => {
      const group = classifyRoom(room);
      const guests: TableRow["guests"] = room.assignedGuests.map((guest) => ({
        id: guest.id,
        name: guestDisplayName(guest),
        username: guest.username,
        detail: assignedStatusLabel(guest),
      }));

      for (const guest of declinedGuestsForGroup(room, group)) {
        if (guests.some((existing) => existing.id === guest.id)) continue;
        guests.push({
          id: guest.id,
          name: guestDisplayName(guest),
          username: guest.username,
          detail: group === "declined" ? "Declined" : "Previously declined",
        });
      }

      return { room, group, guests };
    })
    .sort((a, b) => {
      const groupDiff = GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group);
      if (groupDiff !== 0) return groupDiff;
      return a.room.floor - b.room.floor || a.room.name.localeCompare(b.room.name);
    });
}

const GROUP_ORDER: OfferGroup[] = ["pending", "accepted", "declined", "unassigned"];

const GROUP_LABELS: Record<OfferGroup, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
  unassigned: "Unassigned",
};

export default function AdminRoomOffers({ initialRooms }: AdminRoomOffersProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("cards");

  const grouped = useMemo(() => {
    const buckets: Record<OfferGroup, AdminRoomOffer[]> = {
      pending: [],
      accepted: [],
      declined: [],
      unassigned: [],
    };

    for (const room of [...initialRooms].sort(
      (a, b) => a.floor - b.floor || a.name.localeCompare(b.name),
    )) {
      buckets[classifyRoom(room)].push(room);
    }

    return buckets;
  }, [initialRooms]);

  const tableRows = useMemo(() => buildTableRows(initialRooms), [initialRooms]);

  return (
    <section className="space-y-6 rounded-xl border border-white/20 bg-white/10 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Room offers</h2>
          <p className="mt-1 text-sm text-white/70">
            Who each room is offered to, and whether they&apos;ve accepted.
          </p>
        </div>

        <div className="flex shrink-0 rounded-md border border-white/30 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`rounded px-3 py-1.5 text-xs font-medium ${
              viewMode === "cards"
                ? "bg-white/20 text-white"
                : "text-white/70 hover:text-white"
            }`}
          >
            Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`rounded px-3 py-1.5 text-xs font-medium ${
              viewMode === "table"
                ? "bg-white/20 text-white"
                : "text-white/70 hover:text-white"
            }`}
          >
            Table
          </button>
        </div>
      </div>

      {viewMode === "table" ? (
        <div className="-mx-2 overflow-x-auto sm:mx-0">
          <table className="w-full min-w-[40rem] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/30 bg-[#0f1724] text-[11px] uppercase tracking-wide text-white/60">
                <th className="border border-white/15 px-2 py-1.5 font-medium">Status</th>
                <th className="border border-white/15 px-2 py-1.5 font-medium">Room</th>
                <th className="border border-white/15 px-2 py-1.5 font-medium">Floor</th>
                <th className="border border-white/15 px-2 py-1.5 font-medium">Bed</th>
                <th className="border border-white/15 px-2 py-1.5 font-medium">Guest</th>
                <th className="border border-white/15 px-2 py-1.5 font-medium">Detail</th>
                <th className="border border-white/15 px-2 py-1.5 font-medium">Cap</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="border border-white/15 px-2 py-3 text-white/60"
                  >
                    No rooms yet.
                  </td>
                </tr>
              ) : (
                tableRows.map(({ room, group, guests }, rowIndex) => {
                  const rowTone =
                    rowIndex % 2 === 0
                      ? "bg-[#0f1724]/60 hover:bg-white/[0.06]"
                      : "bg-white/[0.03] hover:bg-white/[0.06]";

                  if (guests.length === 0) {
                    return (
                      <tr key={room.id} className={rowTone}>
                        <td className="border border-white/15 px-2 py-1 text-white/80">
                          {GROUP_LABELS[group]}
                        </td>
                        <td className="border border-white/15 px-2 py-1">
                          <Link
                            href={`/admin/rooms/${room.id}`}
                            className="text-white hover:underline"
                          >
                            {room.name}
                          </Link>
                        </td>
                        <td className="border border-white/15 px-2 py-1 tabular-nums text-white/80">
                          {room.floor}
                        </td>
                        <td className="border border-white/15 px-2 py-1 text-white/80">
                          {room.bedType}
                        </td>
                        <td className="border border-white/15 px-2 py-1 text-white/50">
                          —
                        </td>
                        <td className="border border-white/15 px-2 py-1 text-white/50">
                          —
                        </td>
                        <td className="border border-white/15 px-2 py-1 tabular-nums text-white/80">
                          {room.assignedGuests.length}/{room.assignmentLimit}
                        </td>
                      </tr>
                    );
                  }

                  return guests.map((guest, index) => (
                    <tr key={`${room.id}-${guest.id}`} className={rowTone}>
                      {index === 0 ? (
                        <>
                          <td
                            rowSpan={guests.length}
                            className="border border-white/15 px-2 py-1 align-top text-white/80"
                          >
                            {GROUP_LABELS[group]}
                          </td>
                          <td
                            rowSpan={guests.length}
                            className="border border-white/15 px-2 py-1 align-top"
                          >
                            <Link
                              href={`/admin/rooms/${room.id}`}
                              className="text-white hover:underline"
                            >
                              {room.name}
                            </Link>
                          </td>
                          <td
                            rowSpan={guests.length}
                            className="border border-white/15 px-2 py-1 align-top tabular-nums text-white/80"
                          >
                            {room.floor}
                          </td>
                          <td
                            rowSpan={guests.length}
                            className="border border-white/15 px-2 py-1 align-top text-white/80"
                          >
                            {room.bedType}
                          </td>
                        </>
                      ) : null}
                      <td className="border border-white/15 px-2 py-1">
                        <Link
                          href={`/admin/rsvps/${guest.id}`}
                          className="text-white hover:underline"
                        >
                          {guest.name}
                        </Link>
                        <span className="ml-1 text-white/50">@{guest.username}</span>
                      </td>
                      <td className="border border-white/15 px-2 py-1 text-white/80">
                        {guest.detail}
                      </td>
                      {index === 0 ? (
                        <td
                          rowSpan={guests.length}
                          className="border border-white/15 px-2 py-1 align-top tabular-nums text-white/80"
                        >
                          {room.assignedGuests.length}/{room.assignmentLimit}
                        </td>
                      ) : null}
                    </tr>
                  ));
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        GROUP_ORDER.map((group) => {
          const rooms = grouped[group];

          return (
            <div key={group} className="space-y-3">
              <h3 className="text-sm font-medium uppercase tracking-wide text-white/80">
                {GROUP_LABELS[group]}{" "}
                <span className="normal-case tracking-normal text-white/50">
                  ({rooms.length})
                </span>
              </h3>

              {rooms.length === 0 ? (
                <p className="text-sm text-white/60">None</p>
              ) : (
                <div className="space-y-3">
                  {rooms.map((room) => {
                    const declinedGuests = declinedGuestsForGroup(room, group);

                    return (
                      <div
                        key={room.id}
                        className="rounded-md border border-white/10 bg-[#0f1724] p-4"
                      >
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                          <Link
                            href={`/admin/rooms/${room.id}`}
                            className="font-medium text-white hover:underline"
                          >
                            {room.name}
                          </Link>
                          <p className="text-xs text-white/60">
                            Floor {room.floor} • {room.bedType} •{" "}
                            {room.assignedGuests.length}/{room.assignmentLimit}{" "}
                            assigned
                          </p>
                        </div>

                        {group === "unassigned" ? (
                          <p className="mt-3 text-sm text-white/70">
                            Not offered to anyone
                          </p>
                        ) : null}

                        {room.assignedGuests.length > 0 ? (
                          <ul className="mt-3 space-y-2">
                            {room.assignedGuests.map((guest) => (
                              <li key={guest.id}>
                                <Link
                                  href={`/admin/rsvps/${guest.id}`}
                                  className="block rounded-md border border-white/10 p-2 hover:bg-white/5"
                                >
                                  <p className="text-sm text-white">
                                    {guestDisplayName(guest)}
                                  </p>
                                  <p className="text-xs text-white/70">
                                    @{guest.username} • {assignedStatusLabel(guest)}
                                  </p>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : null}

                        {declinedGuests.length > 0 ? (
                          <div className="mt-3">
                            <p className="mb-2 text-xs text-white/60">
                              {group === "declined"
                                ? "Declined by"
                                : "Previously declined by"}
                            </p>
                            <ul className="space-y-2">
                              {declinedGuests.map((guest) => (
                                <li key={guest.id}>
                                  <Link
                                    href={`/admin/rsvps/${guest.id}`}
                                    className="block rounded-md border border-white/10 p-2 hover:bg-white/5"
                                  >
                                    <p className="text-sm text-white">
                                      {guestDisplayName(guest)}
                                    </p>
                                    <p className="text-xs text-white/70">
                                      @{guest.username}
                                      {group === "declined" ? " • Declined" : ""}
                                    </p>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })
      )}
    </section>
  );
}
