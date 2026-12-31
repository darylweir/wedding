"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AdminCatering from "@/components/admin/AdminCatering";
import AdminGuestSummary from "@/components/admin/AdminGuestSummary";
import { Button, Field, Input, Select } from "@/components/ui/form";
import { guestDisplayName } from "@/lib/guest-name";
import { readError } from "@/lib/read-error";
import { formatNights } from "@/lib/room-nights";
import { listViewQuery, parseListView, type RsvpListView } from "@/lib/rsvp-list-view";
import {
  ACCEPTANCE_STATUSES,
  type AcceptanceStatus,
  type AdminGuest,
  hasNamedSecondGuest,
  RSVP_USER_TYPES,
  type RsvpUserType,
} from "@/lib/rsvp-types";

// A fixed locale and time zone, so the server and browser render the same text.
const createdAtFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Helsinki",
});

function formatRoomSummary(guest: AdminGuest) {
  if (!guest.roomName) {
    if (guest.roomOfferStatus === "REJECTED") {
      return "Own accommodation (room declined)";
    }
    return "Own accommodation";
  }

  if (guest.roomOfferStatus === "ACCEPTED") {
    return `${guest.roomName} (${formatNights(guest)})`;
  }

  if (guest.roomOfferStatus === "OFFERED") {
    return `${guest.roomName} (offered)`;
  }

  return guest.roomName;
}

const STATUS_LABELS: Record<AcceptanceStatus, string> = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
};

type AdminRsvpManagerProps = {
  initialGuests: AdminGuest[];
};

export default function AdminRsvpManager({ initialGuests }: AdminRsvpManagerProps) {
  const router = useRouter();
  const listView = parseListView(useSearchParams());
  const { status: statusFilter, sort: sortOrder } = listView;
  const [username, setUsername] = useState("");
  const [userType, setUserType] = useState<RsvpUserType>("SINGLE");
  const [primaryGuestName, setPrimaryGuestName] = useState("");
  const [secondaryGuestName, setSecondaryGuestName] = useState("");
  const [tertiaryGuestName, setTertiaryGuestName] = useState("");
  const [acceptanceStatus, setAcceptanceStatus] = useState<AcceptanceStatus>("PENDING");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const [deleteLoadingById, setDeleteLoadingById] = useState<Record<string, boolean>>({});

  const guests = useMemo(
    () =>
      [...initialGuests].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [initialGuests],
  );

  const visibleGuests = useMemo(() => {
    const matching =
      statusFilter === "ALL"
        ? guests
        : guests.filter((guest) => guest.acceptanceStatus === statusFilter);
    if (sortOrder === "newest") return matching;

    // Sorting is stable, so each status stays newest first.
    return [...matching].sort(
      (a, b) =>
        ACCEPTANCE_STATUSES.indexOf(a.acceptanceStatus) -
        ACCEPTANCE_STATUSES.indexOf(b.acceptanceStatus),
    );
  }, [guests, statusFilter, sortOrder]);

  function updateListView(change: Partial<RsvpListView>) {
    // Next.js keeps useSearchParams in step with this, without reloading the guests.
    const query = listViewQuery({ ...listView, ...change });
    window.history.replaceState(null, "", `/admin${query}`);
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsCreating(true);

    try {
      const response = await fetch("/api/admin/rsvps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          userType,
          primaryGuestName: primaryGuestName.trim(),
          secondaryGuestName:
            hasNamedSecondGuest(userType) ? secondaryGuestName.trim() || null : null,
          tertiaryGuestName:
            userType === "THREE_ADULTS" ? tertiaryGuestName.trim() || null : null,
          acceptanceStatus,
        }),
      });

      if (!response.ok) {
        setError(await readError(response, "Could not create RSVP user."));
        return;
      }

      setUsername("");
      setUserType("SINGLE");
      setPrimaryGuestName("");
      setSecondaryGuestName("");
      setTertiaryGuestName("");
      setAcceptanceStatus("PENDING");
      router.refresh();
    } catch {
      setError("Something went wrong while creating the RSVP user.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleDelete(id: string) {
    const confirmed = window.confirm("Delete this RSVP user permanently?");
    if (!confirmed) return;

    setDeleteLoadingById((previous) => ({ ...previous, [id]: true }));

    try {
      const response = await fetch(`/api/admin/rsvps/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        setError("Could not delete RSVP user.");
        return;
      }

      router.refresh();
    } catch {
      setError("Could not delete RSVP user.");
    } finally {
      setDeleteLoadingById((previous) => ({ ...previous, [id]: false }));
    }
  }

  return (
    <div className="space-y-8">
      <AdminGuestSummary guests={guests} />
      <AdminCatering guests={guests} />

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-xl border border-white/20 bg-white/10 p-6"
      >
        <h2 className="text-xl font-semibold text-white">Create RSVP user</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Username">
            <Input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="john-smith"
              required
            />
          </Field>
          <Field label="Guest type">
            <Select
              value={userType}
              onChange={(event) => setUserType(event.target.value as RsvpUserType)}
              options={RSVP_USER_TYPES}
            />
          </Field>
          <Field label="Primary guest name">
            <Input
              value={primaryGuestName}
              onChange={(event) => setPrimaryGuestName(event.target.value)}
              placeholder="Jane Doe"
              required
            />
          </Field>
          {hasNamedSecondGuest(userType) ? (
            <Field label="Second guest name">
              <Input
                value={secondaryGuestName}
                onChange={(event) => setSecondaryGuestName(event.target.value)}
                placeholder="John Doe"
                required
              />
            </Field>
          ) : null}
          {userType === "THREE_ADULTS" ? (
            <Field label="Third guest name">
              <Input
                value={tertiaryGuestName}
                onChange={(event) => setTertiaryGuestName(event.target.value)}
                placeholder="Sam Doe"
                required
              />
            </Field>
          ) : null}
          <Field label="Acceptance status">
            <Select
              value={acceptanceStatus}
              onChange={(event) =>
                setAcceptanceStatus(event.target.value as AcceptanceStatus)
              }
              options={ACCEPTANCE_STATUSES}
            />
          </Field>
        </div>
        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
        <Button type="submit" variant="primary" disabled={isCreating}>
          {isCreating ? "Creating..." : "Create RSVP user"}
        </Button>
      </form>

      <section className="rounded-xl border border-white/20 bg-white/10 p-6">
        <h2 className="mb-4 text-xl font-semibold text-white">RSVP users</h2>
        {guests.length === 0 ? (
          <p className="text-white/80">No RSVP users yet.</p>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-4 pb-1 sm:grid-cols-2">
              <Field label="Show">
                <Select
                  value={statusFilter}
                  onChange={(event) =>
                    updateListView({ status: event.target.value as RsvpListView["status"] })
                  }
                >
                  <option value="ALL">All ({guests.length})</option>
                  {ACCEPTANCE_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]} (
                      {guests.filter((guest) => guest.acceptanceStatus === status).length})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Sort by">
                <Select
                  value={sortOrder}
                  onChange={(event) =>
                    updateListView({ sort: event.target.value as RsvpListView["sort"] })
                  }
                >
                  <option value="newest">Newest first</option>
                  <option value="status">Status</option>
                </Select>
              </Field>
            </div>
            {visibleGuests.length === 0 ? (
              <p className="text-white/80">No RSVP users with this status.</p>
            ) : null}
            {visibleGuests.map((guest) => (
              <div
                key={guest.id}
                className="flex flex-col gap-3 rounded-md border border-white/10 bg-[#0f1724] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/rsvps/${guest.id}${listViewQuery(listView)}`}
                    className="block rounded-sm"
                  >
                    <p className="font-medium text-white">{guest.username}</p>
                    <p className="text-sm text-white/80">{guestDisplayName(guest)}</p>
                    <p className="text-xs text-white/60">{guest.acceptanceStatus}</p>
                    <p className="text-xs text-white/70">{formatRoomSummary(guest)}</p>
                    <p className="text-xs text-white/70">
                      Created {createdAtFormat.format(new Date(guest.createdAt))}
                    </p>
                  </Link>
                  {guest.email ? (
                    <a
                      href={`mailto:${guest.email}`}
                      className="break-all text-xs text-rose-200 underline underline-offset-2"
                    >
                      {guest.email}
                    </a>
                  ) : guest.respondedAt ? (
                    <p className="text-xs text-amber-100">No email given</p>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => handleDelete(guest.id)}
                    disabled={deleteLoadingById[guest.id]}
                    variant="danger"
                  >
                    {deleteLoadingById[guest.id] ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
