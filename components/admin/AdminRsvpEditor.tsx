"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type AcceptanceStatus = "PENDING" | "ACCEPTED" | "DECLINED";
type RsvpUserType = "SINGLE" | "COUPLE" | "SINGLE_WITH_PLUS_ONE";

type Guest = {
  id: string;
  username: string;
  userType: RsvpUserType;
  primaryGuestName: string;
  secondaryGuestName: string | null;
  acceptanceStatus: AcceptanceStatus;
  roomOfferStatus: "NONE" | "OFFERED" | "ACCEPTED" | "REJECTED";
  roomId: string | null;
  roomName: string | null;
  lastRejectedRoomName: string | null;
  wantsFridayNight: boolean | null;
  wantsSaturdayNight: boolean | null;
  wantsSundayNight: boolean | null;
  passwordIsSet: boolean;
  inviteCode: string;
  createdAt: string;
  updatedAt: string;
};

function formatAcceptedNights(guest: Guest) {
  if (guest.roomOfferStatus !== "ACCEPTED") return null;

  if (
    guest.wantsFridayNight &&
    guest.wantsSaturdayNight &&
    guest.wantsSundayNight
  ) {
    return "Whole weekend (Fri–Mon)";
  }

  const nights = [
    guest.wantsFridayNight ? "Fri" : null,
    guest.wantsSaturdayNight ? "Sat" : null,
    guest.wantsSundayNight ? "Sun" : null,
  ].filter(Boolean);

  return nights.length > 0 ? nights.join(", ") : "Accepted (nights unspecified)";
}

type AdminRsvpEditorProps = {
  guest: Guest;
  rooms: Array<{
    id: string;
    name: string;
    floor: number;
    assignmentLimit: number;
    assignedCount: number;
  }>;
};

const statusOptions: AcceptanceStatus[] = ["PENDING", "ACCEPTED", "DECLINED"];
const userTypeOptions: RsvpUserType[] = ["SINGLE", "COUPLE", "SINGLE_WITH_PLUS_ONE"];

export default function AdminRsvpEditor({ guest, rooms }: AdminRsvpEditorProps) {
  const router = useRouter();
  const [username, setUsername] = useState(guest.username);
  const [userType, setUserType] = useState<RsvpUserType>(guest.userType);
  const [primaryGuestName, setPrimaryGuestName] = useState(guest.primaryGuestName);
  const [secondaryGuestName, setSecondaryGuestName] = useState(
    guest.secondaryGuestName ?? "",
  );
  const [acceptanceStatus, setAcceptanceStatus] = useState<AcceptanceStatus>(
    guest.acceptanceStatus,
  );
  const [roomId, setRoomId] = useState<string>(guest.roomId ?? "");
  const [error, setError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordIsSet, setPasswordIsSet] = useState(guest.passwordIsSet);
  const [isSaving, setIsSaving] = useState(false);
  const [isRejectingRoom, setIsRejectingRoom] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);

    try {
      const response = await fetch(`/api/admin/rsvps/${guest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          userType,
          primaryGuestName: primaryGuestName.trim(),
          secondaryGuestName:
            userType === "SINGLE" ? null : secondaryGuestName.trim() || null,
          roomId: roomId || null,
          markRoomRejected: false,
          acceptanceStatus,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(payload?.error ?? "Could not update RSVP user.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Could not update RSVP user.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRejectRoom() {
    if (!guest.roomId && !roomId) {
      setError("No assigned room to reject.");
      return;
    }

    setError("");
    setIsRejectingRoom(true);

    try {
      const response = await fetch(`/api/admin/rsvps/${guest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          userType,
          primaryGuestName: primaryGuestName.trim(),
          secondaryGuestName:
            userType === "SINGLE" ? null : secondaryGuestName.trim() || null,
          roomId: roomId || null,
          markRoomRejected: true,
          acceptanceStatus,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(payload?.error ?? "Could not mark room as rejected.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Could not mark room as rejected.");
    } finally {
      setIsRejectingRoom(false);
    }
  }

  async function handleResetPassword() {
    if (!passwordIsSet) return;

    const confirmed = window.confirm(
      "Reset this guest's password? They will be signed out and will need their invite code to choose a new password.",
    );
    if (!confirmed) return;

    setError("");
    setPasswordMessage("");
    setIsResettingPassword(true);

    try {
      const response = await fetch(`/api/admin/rsvps/${guest.id}/reset-password`, {
        method: "POST",
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(payload?.error ?? "Could not reset password.");
        return;
      }

      setPasswordIsSet(false);
      setPasswordMessage(
        "Password reset. This guest can now choose a new password using their invite code.",
      );
    } catch {
      setError("Could not reset password.");
    } finally {
      setIsResettingPassword(false);
    }
  }

  const acceptedNightsLabel = formatAcceptedNights(guest);

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-white/20 bg-white/10 p-6"
    >
      <h1 className="text-3xl font-serif italic text-white">Edit RSVP user</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2">
          <span className="block text-sm text-white/90">Username</span>
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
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
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
            required
          />
        </label>
        {userType !== "SINGLE" ? (
          <label className="space-y-2">
            <span className="block text-sm text-white/90">
              {userType === "COUPLE" ? "Second guest name" : "Plus one name (if known)"}
            </span>
            <input
              value={secondaryGuestName}
              onChange={(event) => setSecondaryGuestName(event.target.value)}
              className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
              required={userType === "COUPLE"}
            />
          </label>
        ) : null}
        <label className="space-y-2">
          <span className="block text-sm text-white/90">Acceptance status</span>
          <select
            value={acceptanceStatus}
            onChange={(event) => setAcceptanceStatus(event.target.value as AcceptanceStatus)}
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
          >
            {statusOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-2">
          <span className="block text-sm text-white/90">Assigned room</span>
          <select
            value={roomId}
            onChange={(event) => setRoomId(event.target.value)}
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300"
          >
            <option value="">Own accommodation</option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name} (Floor {room.floor}, {room.assignedCount}/{room.assignmentLimit})
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs text-white/70">
        Room offer status: {guest.roomOfferStatus}
        {acceptedNightsLabel ? ` • Nights: ${acceptedNightsLabel}` : ""}
        {guest.lastRejectedRoomName ? ` • Last rejected: ${guest.lastRejectedRoomName}` : ""}
      </p>
      <div className="space-y-2 rounded-md border border-white/10 bg-[#0f1724] p-4">
        <p className="text-sm text-white/90">
          Password: {passwordIsSet ? "Set" : "Not set"}
        </p>
        <p className="text-sm text-white/90">
          Invite code: <span className="font-mono">{guest.inviteCode}</span>
        </p>
        <p className="text-xs text-white/70">
          {passwordIsSet
            ? "Resetting signs this guest out. They need their invite code to choose a new password."
            : "This guest needs their invite code to choose a password."}
        </p>
        {passwordMessage ? <p className="text-sm text-emerald-300">{passwordMessage}</p> : null}
        <button
          type="button"
          onClick={handleResetPassword}
          className="rounded-md border border-amber-300/60 px-4 py-2 text-amber-100 hover:bg-amber-300/20 disabled:opacity-50"
          disabled={!passwordIsSet || isResettingPassword}
        >
          {isResettingPassword ? "Resetting..." : "Reset password"}
        </button>
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex gap-3">
        <button
          type="submit"
          className="rounded-md bg-rose-400 px-4 py-2 font-medium text-[#1a2332] transition hover:bg-rose-300 disabled:opacity-50"
          disabled={isSaving}
        >
          {isSaving ? "Saving..." : "Save changes"}
        </button>
        <button
          type="button"
          onClick={handleRejectRoom}
          className="rounded-md border border-amber-300/60 px-4 py-2 text-amber-100 hover:bg-amber-300/20 disabled:opacity-50"
          disabled={isRejectingRoom || (!guest.roomId && !roomId)}
        >
          {isRejectingRoom ? "Rejecting..." : "Mark room rejected"}
        </button>
        <button
          type="button"
          onClick={() => router.push("/admin")}
          className="rounded-md border border-white/30 px-4 py-2 text-white hover:bg-white/10"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
