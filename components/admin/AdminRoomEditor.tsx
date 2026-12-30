"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input } from "@/components/ui/form";
import { guestDisplayName } from "@/lib/guest-name";
import { readError } from "@/lib/read-error";
import type { AdminRoom, GuestLink } from "@/lib/rsvp-types";

type AdminRoomEditorProps = {
  room: AdminRoom & { assignedGuests: GuestLink[] };
};

export default function AdminRoomEditor({ room }: AdminRoomEditorProps) {
  const router = useRouter();
  const [name, setName] = useState(room.name);
  const [floor, setFloor] = useState(String(room.floor));
  const [bedType, setBedType] = useState(room.bedType);
  const [hasEnsuiteBathroom, setHasEnsuiteBathroom] = useState(room.hasEnsuiteBathroom);
  const [assignmentLimit, setAssignmentLimit] = useState(String(room.assignmentLimit));
  const [allowsCampBedsForChildren, setAllowsCampBedsForChildren] = useState(
    room.allowsCampBedsForChildren,
  );
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);

    try {
      const response = await fetch(`/api/admin/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          floor: Number(floor),
          bedType: bedType.trim(),
          hasEnsuiteBathroom,
          assignmentLimit: Number(assignmentLimit),
          allowsCampBedsForChildren,
        }),
      });

      if (!response.ok) {
        setError(await readError(response, "Could not update room."));
        return;
      }

      router.replace("/admin?tab=rooms");
      router.refresh();
    } catch {
      setError("Could not update room.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-white/20 bg-white/10 p-6"
    >
      <h1 className="text-3xl font-serif italic text-white">Edit room</h1>
      <p className="text-xs text-white/70">
        Current assignments: {room.assignedCount}. Assignment limit cannot be set below this.
      </p>
      <section className="rounded-md border border-white/10 bg-[#0f1724] p-4">
        <h2 className="mb-2 text-sm font-medium text-white">Assigned RSVPs</h2>
        {room.assignedGuests.length === 0 ? (
          <p className="text-xs text-white/70">No RSVPs currently assigned.</p>
        ) : (
          <div className="space-y-2">
            {room.assignedGuests.map((guest) => (
              <Link
                key={guest.id}
                href={`/admin/rsvps/${guest.id}`}
                className="block rounded-md border border-white/10 p-2 hover:bg-white/5"
              >
                <p className="text-sm text-white">{guestDisplayName(guest)}</p>
                <p className="text-xs text-white/70">@{guest.username}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Room name">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
        <Field label="Floor">
          <Input
            type="number"
            value={floor}
            onChange={(event) => setFloor(event.target.value)}
            min={0}
            required
          />
        </Field>
        <Field label="Assignment limit">
          <Input
            type="number"
            value={assignmentLimit}
            onChange={(event) => setAssignmentLimit(event.target.value)}
            min={1}
            required
          />
        </Field>
        <Field label="Bed type">
          <Input
            value={bedType}
            onChange={(event) => setBedType(event.target.value)}
            required
          />
        </Field>
        <label className="flex items-center gap-2 pt-8 text-sm text-white/90">
          <input
            type="checkbox"
            checked={hasEnsuiteBathroom}
            onChange={(event) => setHasEnsuiteBathroom(event.target.checked)}
          />
          Has en-suite bathroom
        </label>
        <label className="flex items-center gap-2 pt-8 text-sm text-white/90">
          <input
            type="checkbox"
            checked={allowsCampBedsForChildren}
            onChange={(event) => setAllowsCampBedsForChildren(event.target.checked)}
          />
          Allows camp beds for children
        </label>
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex gap-3">
        <Button type="submit" variant="primary" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save changes"}
        </Button>
        <Button
          onClick={() => router.push("/admin?tab=rooms")}
          variant="outline"
          className="px-4 py-2 text-white"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
