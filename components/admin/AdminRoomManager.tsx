"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Room = {
  id: string;
  name: string;
  floor: number;
  hasEnsuiteBathroom: boolean;
  bedType: string;
  allowsCampBedsForChildren: boolean;
  assignmentLimit: number;
  assignedCount: number;
};

type AdminRoomManagerProps = {
  initialRooms: Room[];
};

export default function AdminRoomManager({ initialRooms }: AdminRoomManagerProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [floor, setFloor] = useState("0");
  const [bedType, setBedType] = useState("");
  const [hasEnsuiteBathroom, setHasEnsuiteBathroom] = useState(true);
  const [assignmentLimit, setAssignmentLimit] = useState("1");
  const [allowsCampBedsForChildren, setAllowsCampBedsForChildren] = useState(false);
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [savingById, setSavingById] = useState<Record<string, boolean>>({});

  const rooms = useMemo(
    () => [...initialRooms].sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name)),
    [initialRooms],
  );

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsCreating(true);

    try {
      const response = await fetch("/api/admin/rooms", {
        method: "POST",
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
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(payload?.error ?? "Could not create room.");
        return;
      }

      setName("");
      setFloor("0");
      setBedType("");
      setHasEnsuiteBathroom(true);
      setAssignmentLimit("1");
      setAllowsCampBedsForChildren(false);
      router.refresh();
    } catch {
      setError("Could not create room.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleDelete(id: string) {
    const confirmed = window.confirm("Delete this room?");
    if (!confirmed) return;

    setSavingById((previous) => ({ ...previous, [id]: true }));
    setError("");

    try {
      const response = await fetch(`/api/admin/rooms/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(payload?.error ?? "Could not delete room.");
        return;
      }

      router.refresh();
    } catch {
      setError("Could not delete room.");
    } finally {
      setSavingById((previous) => ({ ...previous, [id]: false }));
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-white/20 bg-white/10 p-6">
      <h2 className="text-xl font-semibold text-white">Rooms</h2>
      <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2">
          <span className="block text-sm text-white/90">Room name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none focus:ring-2 focus:ring-rose-300"
            required
          />
        </label>
        <label className="space-y-2">
          <span className="block text-sm text-white/90">Floor</span>
          <input
            type="number"
            value={floor}
            onChange={(event) => setFloor(event.target.value)}
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none focus:ring-2 focus:ring-rose-300"
            min={0}
            required
          />
        </label>
        <label className="space-y-2">
          <span className="block text-sm text-white/90">Assignment limit</span>
          <input
            type="number"
            value={assignmentLimit}
            onChange={(event) => setAssignmentLimit(event.target.value)}
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none focus:ring-2 focus:ring-rose-300"
            min={1}
            required
          />
        </label>
        <label className="space-y-2">
          <span className="block text-sm text-white/90">Bed type</span>
          <input
            value={bedType}
            onChange={(event) => setBedType(event.target.value)}
            className="w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none focus:ring-2 focus:ring-rose-300"
            placeholder="King, twin, bunk..."
            required
          />
        </label>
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
        {error ? <p className="text-sm text-rose-300 sm:col-span-2">{error}</p> : null}
        <button
          type="submit"
          className="rounded-md border border-white/40 bg-white/20 px-4 py-2 font-medium text-white transition hover:bg-white/30 disabled:opacity-50 sm:col-span-2 sm:w-fit"
          disabled={isCreating}
        >
          {isCreating ? "Creating..." : "Add room"}
        </button>
      </form>

      <div className="space-y-3">
        {rooms.length === 0 ? (
          <p className="text-white/80">No rooms yet.</p>
        ) : (
          rooms.map((room) => (
            <div
              key={room.id}
              className="flex flex-col gap-2 rounded-md border border-white/10 bg-[#0f1724] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <Link href={`/admin/rooms/${room.id}`} className="flex-1 rounded-sm">
                <p className="font-medium text-white">{room.name}</p>
                <p className="text-xs text-white/70">
                  Floor {room.floor} • {room.bedType} •{" "}
                  {room.hasEnsuiteBathroom ? "En-suite" : "Shared bathroom"} • Capacity{" "}
                  {room.assignedCount}/{room.assignmentLimit} •{" "}
                  {room.allowsCampBedsForChildren ? "Camp beds allowed" : "No camp beds"}
                </p>
              </Link>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleDelete(room.id)}
                  disabled={savingById[room.id]}
                  className="rounded-md border border-rose-300/60 px-3 py-2 text-sm text-rose-200 hover:bg-rose-400/20 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
