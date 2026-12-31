import { notFound } from "next/navigation";
import { toInvitation } from "@/app/api/rsvp/_shared";
import AdminRsvpEditor from "@/components/admin/AdminRsvpEditor";
import { RsvpDetails } from "@/components/rsvp/RsvpSummary";
import { requireAdminAuth } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { findRoom, ROOMS } from "@/lib/rooms";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminRsvpEditPage({ params }: PageProps) {
  await requireAdminAuth();

  const { id } = await params;
  const guest = await db.rsvpGuest.findUnique({
    where: { id },
    include: { children: { orderBy: { createdAt: "asc" } } },
  });

  if (!guest) {
    notFound();
  }

  const assignments = await db.rsvpGuest.groupBy({ by: ["roomId"], _count: true });
  const respondedAt = guest.respondedAt?.toISOString() ?? null;
  const invitation = { ...(await toInvitation(guest)), respondedAt };

  return (
    <main className="min-h-screen bg-[#1a2332] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <AdminRsvpEditor
          guest={{
            id: guest.id,
            username: guest.username,
            email: guest.email,
            userType: guest.userType,
            primaryGuestName: guest.primaryGuestName,
            secondaryGuestName: guest.secondaryGuestName,
            tertiaryGuestName: guest.tertiaryGuestName,
            acceptanceStatus: guest.acceptanceStatus,
            roomOfferStatus: guest.roomOfferStatus,
            roomId: guest.roomId,
            roomName: findRoom(guest.roomId)?.name ?? null,
            lastRejectedRoomName: findRoom(guest.lastRejectedRoomId)?.name ?? null,
            wantsFridayNight: guest.wantsFridayNight,
            wantsSaturdayNight: guest.wantsSaturdayNight,
            wantsSundayNight: guest.wantsSundayNight,
            passwordIsSet: Boolean(guest.passwordHash),
            hasResponded: respondedAt !== null,
            createdAt: guest.createdAt.toISOString(),
            updatedAt: guest.updatedAt.toISOString(),
          }}
          rooms={ROOMS.map((room) => ({
            id: room.id,
            name: room.name,
            floor: room.floor,
            assignmentLimit: room.assignmentLimit,
            assignedCount: assignments.find(({ roomId }) => roomId === room.id)?._count ?? 0,
          }))}
        >
          <section className="space-y-2 text-white">
            <h2 className="text-xl font-semibold">Guest&apos;s answers</h2>
            {respondedAt ? (
              <RsvpDetails guest={invitation} />
            ) : (
              <p className="text-sm text-white/70">This guest hasn&apos;t sent their RSVP yet.</p>
            )}
          </section>
        </AdminRsvpEditor>
      </div>
    </main>
  );
}
