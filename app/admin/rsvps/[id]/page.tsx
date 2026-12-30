import { notFound } from "next/navigation";
import AdminRsvpEditor from "@/components/admin/AdminRsvpEditor";
import { requireAdminAuth } from "@/lib/admin-auth";
import { db } from "@/lib/db";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminRsvpEditPage({ params }: PageProps) {
  await requireAdminAuth();

  const { id } = await params;
  const guest = await db.rsvpGuest.findUnique({
    where: { id },
    include: { room: true, lastRejectedRoom: true },
  });

  const rooms = await db.room.findMany({
    orderBy: [{ floor: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: { assignedGuests: true },
      },
    },
  });

  if (!guest) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#1a2332] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <AdminRsvpEditor
          guest={{
            id: guest.id,
            username: guest.username,
            userType: guest.userType,
            primaryGuestName: guest.primaryGuestName,
            secondaryGuestName: guest.secondaryGuestName,
            acceptanceStatus: guest.acceptanceStatus,
            roomOfferStatus: guest.roomOfferStatus,
            roomId: guest.roomId,
            roomName: guest.room?.name ?? null,
            lastRejectedRoomName: guest.lastRejectedRoom?.name ?? null,
            wantsFridayNight: guest.wantsFridayNight,
            wantsSaturdayNight: guest.wantsSaturdayNight,
            wantsSundayNight: guest.wantsSundayNight,
            inviteCode: guest.inviteCode,
            passwordIsSet: Boolean(guest.passwordHash),
            createdAt: guest.createdAt.toISOString(),
            updatedAt: guest.updatedAt.toISOString(),
          }}
          rooms={rooms.map((room) => ({
            id: room.id,
            name: room.name,
            floor: room.floor,
            assignmentLimit: room.assignmentLimit,
            assignedCount: room._count.assignedGuests,
          }))}
        />
      </div>
    </main>
  );
}
