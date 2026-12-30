import AdminDashboardTabs from "@/components/admin/AdminDashboardTabs";
import { requireAdminAuth } from "@/lib/admin-auth";
import { db } from "@/lib/db";

export default async function AdminPage() {
  await requireAdminAuth();

  const guests = await db.rsvpGuest.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      room: true,
      children: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          age: true,
          dietary: true,
          dietaryPreferences: true,
          needsMeal: true,
        },
      },
    },
  });

  const rooms = await db.room.findMany({
    orderBy: [{ floor: "asc" }, { name: "asc" }],
    include: {
      assignedGuests: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          username: true,
          userType: true,
          primaryGuestName: true,
          secondaryGuestName: true,
          roomOfferStatus: true,
          wantsFridayNight: true,
          wantsSaturdayNight: true,
          wantsSundayNight: true,
        },
      },
      rejectedByGuests: {
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          username: true,
          userType: true,
          primaryGuestName: true,
          secondaryGuestName: true,
          roomOfferStatus: true,
          roomId: true,
        },
      },
      _count: {
        select: { assignedGuests: true },
      },
    },
  });

  return (
    <main className="min-h-screen bg-[#1a2332] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <AdminDashboardTabs
          initialRooms={rooms.map((room) => ({
            id: room.id,
            name: room.name,
            floor: room.floor,
            hasEnsuiteBathroom: room.hasEnsuiteBathroom,
            bedType: room.bedType,
            allowsCampBedsForChildren: room.allowsCampBedsForChildren,
            assignmentLimit: room.assignmentLimit,
            assignedCount: room._count.assignedGuests,
          }))}
          initialRoomOffers={rooms.map((room) => ({
            id: room.id,
            name: room.name,
            floor: room.floor,
            bedType: room.bedType,
            assignmentLimit: room.assignmentLimit,
            assignedGuests: room.assignedGuests,
            declinedByGuests: room.rejectedByGuests
              .filter((guest) => guest.roomId !== room.id)
              .map(({ roomId: _roomId, ...guest }) => guest),
          }))}
          initialGuests={guests.map((guest) => ({
            id: guest.id,
            username: guest.username,
            userType: guest.userType,
            primaryGuestName: guest.primaryGuestName,
            secondaryGuestName: guest.secondaryGuestName,
            acceptanceStatus: guest.acceptanceStatus,
            primaryAcceptanceStatus: guest.primaryAcceptanceStatus,
            secondaryAcceptanceStatus: guest.secondaryAcceptanceStatus,
            respondedAt: guest.respondedAt?.toISOString() ?? null,
            childCount: guest.children.length,
            children: guest.children,
            email: guest.email,
            primaryDietary: guest.primaryDietary,
            primaryDietaryNotes: guest.primaryDietaryNotes,
            secondaryDietary: guest.secondaryDietary,
            secondaryDietaryNotes: guest.secondaryDietaryNotes,
            dietaryAnswered: guest.dietaryAnswered,
            roomOfferStatus: guest.roomOfferStatus,
            roomName: guest.room?.name ?? null,
            wantsFridayNight: guest.wantsFridayNight,
            wantsSaturdayNight: guest.wantsSaturdayNight,
            wantsSundayNight: guest.wantsSundayNight,
            createdAt: guest.createdAt.toISOString(),
            updatedAt: guest.updatedAt.toISOString(),
          }))}
        />
      </div>
    </main>
  );
}
