"use client";

import { FormEvent, type ReactNode, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AdminConfirmationEmail from "@/components/admin/AdminConfirmationEmail";
import { Button, Field, Input, Select } from "@/components/ui/form";
import { readError } from "@/lib/read-error";
import { formatNights } from "@/lib/room-nights";
import { floorLabel, type Room } from "@/lib/rooms";
import { listViewQuery, parseListView } from "@/lib/rsvp-list-view";
import {
  ACCEPTANCE_STATUSES,
  type AcceptanceStatus,
  type AdminGuest,
  type AdultDietary,
  hasNamedSecondGuest,
  RSVP_USER_TYPES,
  type RsvpUserType,
} from "@/lib/rsvp-types";

type AdminRsvpEditorProps = {
  guest: Omit<
    AdminGuest,
    | "primaryAcceptanceStatus"
    | "secondaryAcceptanceStatus"
    | "tertiaryAcceptanceStatus"
    | "respondedAt"
    | "childCount"
    | "children"
    | keyof AdultDietary
  > & {
    roomId: string | null;
    lastRejectedRoomName: string | null;
    passwordIsSet: boolean;
    hasResponded: boolean;
  };
  rooms: Array<Pick<Room, "id" | "name" | "floor" | "assignmentLimit"> & { assignedCount: number }>;
  /** The guest's saved answers, shown read-only among the fields. */
  children: ReactNode;
};

export default function AdminRsvpEditor({ guest, rooms, children }: AdminRsvpEditorProps) {
  const router = useRouter();
  // Go back to the list as the admin left it.
  const listHref = `/admin${listViewQuery(parseListView(useSearchParams()))}`;
  const [username, setUsername] = useState(guest.username);
  const [userType, setUserType] = useState<RsvpUserType>(guest.userType);
  const [primaryGuestName, setPrimaryGuestName] = useState(guest.primaryGuestName);
  const [secondaryGuestName, setSecondaryGuestName] = useState(
    guest.secondaryGuestName ?? "",
  );
  const [tertiaryGuestName, setTertiaryGuestName] = useState(guest.tertiaryGuestName ?? "");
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

  async function saveGuest({ markRoomRejected }: { markRoomRejected: boolean }) {
    const fallbackError = markRoomRejected
      ? "Could not mark room as rejected."
      : "Could not update RSVP user.";
    const setIsBusy = markRoomRejected ? setIsRejectingRoom : setIsSaving;

    setError("");
    setIsBusy(true);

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
          tertiaryGuestName:
            userType === "THREE_ADULTS" ? tertiaryGuestName.trim() || null : null,
          roomId: roomId || null,
          markRoomRejected,
          acceptanceStatus,
        }),
      });

      if (!response.ok) {
        setError(await readError(response, fallbackError));
        return;
      }

      router.replace(listHref);
      router.refresh();
    } catch {
      setError(fallbackError);
    } finally {
      setIsBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return saveGuest({ markRoomRejected: false });
  }

  async function handleRejectRoom() {
    if (!guest.roomId && !roomId) {
      setError("No assigned room to reject.");
      return;
    }

    await saveGuest({ markRoomRejected: true });
  }

  async function handleResetPassword() {
    if (!passwordIsSet) return;

    const confirmed = window.confirm(
      "Reset this guest's password? They will be signed out and must choose a new password the next time they open their RSVP.",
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
        setError(await readError(response, "Could not reset password."));
        return;
      }

      setPasswordIsSet(false);
      setPasswordMessage(
        "Password reset. This guest can choose a new password the next time they open their RSVP.",
      );
    } catch {
      setError("Could not reset password.");
    } finally {
      setIsResettingPassword(false);
    }
  }

  const acceptedNightsLabel =
    guest.roomOfferStatus === "ACCEPTED"
      ? formatNights(guest, {
          wholeWeekend: "Whole weekend (Fri–Mon)",
          unspecified: "Accepted (nights unspecified)",
        })
      : null;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-white/20 bg-white/10 p-6"
    >
      <h1 className="text-3xl font-serif italic text-white">Edit RSVP user</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Username">
          <Input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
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
            required
          />
        </Field>
        {userType !== "SINGLE" ? (
          <Field
            label={
              hasNamedSecondGuest(userType) ? "Second guest name" : "Plus one name (if known)"
            }
          >
            <Input
              value={secondaryGuestName}
              onChange={(event) => setSecondaryGuestName(event.target.value)}
              required={hasNamedSecondGuest(userType)}
            />
          </Field>
        ) : null}
        {userType === "THREE_ADULTS" ? (
          <Field label="Third guest name">
            <Input
              value={tertiaryGuestName}
              onChange={(event) => setTertiaryGuestName(event.target.value)}
              required
            />
          </Field>
        ) : null}
        <Field label="Acceptance status">
          <Select
            value={acceptanceStatus}
            onChange={(event) => setAcceptanceStatus(event.target.value as AcceptanceStatus)}
            options={ACCEPTANCE_STATUSES}
          />
        </Field>
        <Field label="Assigned room">
          <Select value={roomId} onChange={(event) => setRoomId(event.target.value)}>
            <option value="">Own accommodation</option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name} ({floorLabel(room.floor)}, {room.assignedCount}/{room.assignmentLimit})
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="text-xs text-white/70">
        Room offer status: {guest.roomOfferStatus}
        {acceptedNightsLabel ? ` • Nights: ${acceptedNightsLabel}` : ""}
        {guest.lastRejectedRoomName ? ` • Last rejected: ${guest.lastRejectedRoomName}` : ""}
      </p>
      {children}
      <AdminConfirmationEmail
        guestId={guest.id}
        email={guest.email}
        hasResponded={guest.hasResponded}
      />
      <div className="space-y-2 rounded-md border border-white/10 bg-[#0f1724] p-4">
        <p className="text-sm text-white/90">
          Password: {passwordIsSet ? "Set" : "Not set"}
        </p>
        <p className="text-xs text-white/70">
          {passwordIsSet
            ? "Resetting signs this guest out. They choose a new password the next time they open their RSVP."
            : "This guest will choose a password the next time they open their RSVP."}
        </p>
        {passwordMessage ? <p className="text-sm text-emerald-300">{passwordMessage}</p> : null}
        <Button
          onClick={handleResetPassword}
          variant="warning"
          disabled={!passwordIsSet || isResettingPassword}
        >
          {isResettingPassword ? "Resetting..." : "Reset password"}
        </Button>
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex gap-3">
        <Button type="submit" variant="accent" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save changes"}
        </Button>
        <Button
          onClick={handleRejectRoom}
          variant="warning"
          disabled={isRejectingRoom || (!guest.roomId && !roomId)}
        >
          {isRejectingRoom ? "Rejecting..." : "Mark room rejected"}
        </Button>
        <Button
          onClick={() => router.push(listHref)}
          variant="outline"
          className="px-4 py-2 text-white"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
