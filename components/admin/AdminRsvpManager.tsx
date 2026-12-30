"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AdminGuestSummary from "@/components/admin/AdminGuestSummary";

type AcceptanceStatus = "PENDING" | "ACCEPTED" | "DECLINED";
type RsvpUserType = "SINGLE" | "COUPLE" | "SINGLE_WITH_PLUS_ONE";

type Guest = {
  id: string;
  username: string;
  inviteCode: string;
  userType: RsvpUserType;
  primaryGuestName: string;
  secondaryGuestName: string | null;
  acceptanceStatus: AcceptanceStatus;
  primaryAcceptanceStatus: AcceptanceStatus;
  secondaryAcceptanceStatus: AcceptanceStatus | null;
  respondedAt: string | null;
  childCount: number;
  roomOfferStatus: "NONE" | "OFFERED" | "ACCEPTED" | "REJECTED";
  roomName: string | null;
  wantsFridayNight: boolean | null;
  wantsSaturdayNight: boolean | null;
  wantsSundayNight: boolean | null;
  createdAt: string;
  updatedAt: string;
};

function formatRoomSummary(guest: Guest) {
  if (!guest.roomName) {
    if (guest.roomOfferStatus === "REJECTED") {
      return "Own accommodation (room declined)";
    }
    return "Own accommodation";
  }

  if (guest.roomOfferStatus === "ACCEPTED") {
    const nights =
      guest.wantsFridayNight && guest.wantsSaturdayNight && guest.wantsSundayNight
        ? "whole weekend"
        : [
            guest.wantsFridayNight ? "Fri" : null,
            guest.wantsSaturdayNight ? "Sat" : null,
            guest.wantsSundayNight ? "Sun" : null,
          ]
            .filter(Boolean)
            .join(", ") || "accepted";

    return `${guest.roomName} (${nights})`;
  }

  if (guest.roomOfferStatus === "OFFERED") {
    return `${guest.roomName} (offered)`;
  }

  return guest.roomName;
}

const statusOptions: AcceptanceStatus[] = ["PENDING", "ACCEPTED", "DECLINED"];
const userTypeOptions: RsvpUserType[] = ["SINGLE", "COUPLE", "SINGLE_WITH_PLUS_ONE"];

type AdminRsvpManagerProps = {
  initialGuests: Guest[];
};

export default function AdminRsvpManager({ initialGuests }: AdminRsvpManagerProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [userType, setUserType] = useState<RsvpUserType>("SINGLE");
  const [primaryGuestName, setPrimaryGuestName] = useState("");
  const [secondaryGuestName, setSecondaryGuestName] = useState("");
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
            userType === "COUPLE" ? secondaryGuestName.trim() || null : null,
          acceptanceStatus,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(payload?.error ?? "Could not create RSVP user.");
        return;
      }

      setUsername("");
      setUserType("SINGLE");
      setPrimaryGuestName("");
      setSecondaryGuestName("");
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
      <AdminGuestSummary
        guests={guests.map((guest) => ({
          userType: guest.userType,
          acceptanceStatus: guest.acceptanceStatus,
          primaryAcceptanceStatus: guest.primaryAcceptanceStatus,
          secondaryAcceptanceStatus: guest.secondaryAcceptanceStatus,
          secondaryGuestName: guest.secondaryGuestName,
          respondedAt: guest.respondedAt,
          childCount: guest.childCount,
        }))}
      />

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-xl border border-white/20 bg-white/10 p-6"
      >
        <h2 className="text-xl font-semibold text-white">Create RSVP user</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="block text-sm text-white/90">Username</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="john-smith"
              className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
              required
            />
          </label>
          <label className="space-y-2">
            <span className="block text-sm text-white/90">Guest type</span>
            <select
              value={userType}
              onChange={(event) => setUserType(event.target.value as RsvpUserType)}
              className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
            >
              {userTypeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="block text-sm text-white/90">Primary guest name</span>
            <input
              value={primaryGuestName}
              onChange={(event) => setPrimaryGuestName(event.target.value)}
              placeholder="Jane Doe"
              className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
              required
            />
          </label>
          {userType === "COUPLE" ? (
            <label className="space-y-2">
              <span className="block text-sm text-white/90">Second guest name</span>
              <input
                value={secondaryGuestName}
                onChange={(event) => setSecondaryGuestName(event.target.value)}
                placeholder="John Doe"
                className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
                required
              />
            </label>
          ) : null}
          <label className="space-y-2">
            <span className="block text-sm text-white/90">Acceptance status</span>
            <select
              value={acceptanceStatus}
              onChange={(event) =>
                setAcceptanceStatus(event.target.value as AcceptanceStatus)
              }
              className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
            >
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
        <button
          type="submit"
          className="rounded-md border border-white/40 bg-white/20 px-4 py-2 font-medium text-white transition hover:bg-white/30 disabled:opacity-50"
          disabled={isCreating}
        >
          {isCreating ? "Creating..." : "Create RSVP user"}
        </button>
      </form>

      <section className="rounded-xl border border-white/20 bg-white/10 p-6">
        <h2 className="mb-4 text-xl font-semibold text-white">RSVP users</h2>
        {guests.length === 0 ? (
          <p className="text-white/80">No RSVP users yet.</p>
        ) : (
          <div className="space-y-3">
            {guests.map((guest) => {
              const guestDisplayName =
                guest.userType === "COUPLE" && guest.secondaryGuestName
                  ? `${guest.primaryGuestName} + ${guest.secondaryGuestName}`
                  : guest.primaryGuestName;

              return (
                <div
                  key={guest.id}
                  className="flex flex-col gap-3 rounded-md border border-white/10 bg-[#0f1724] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <Link href={`/admin/rsvps/${guest.id}`} className="flex-1 rounded-sm">
                    <p className="font-medium text-white">{guest.username}</p>
                    <p className="text-sm text-white/80">{guestDisplayName}</p>
                    <p className="text-xs text-white/70">
                      Invite code: <span className="font-mono">{guest.inviteCode}</span>
                    </p>
                    <p className="text-xs text-white/60">{guest.acceptanceStatus}</p>
                    <p className="text-xs text-white/70">{formatRoomSummary(guest)}</p>
                    <p className="text-xs text-white/70">
                      Created {new Date(guest.createdAt).toLocaleString()}
                    </p>
                  </Link>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleDelete(guest.id)}
                      disabled={deleteLoadingById[guest.id]}
                      className="rounded-md border border-rose-300/60 px-3 py-2 text-sm text-rose-200 hover:bg-rose-400/20 disabled:opacity-50"
                    >
                      {deleteLoadingById[guest.id] ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
