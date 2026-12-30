import AdminDashboardTabs from "@/components/admin/AdminDashboardTabs";
import { requireAdminAuth } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { findRoom, ROOMS } from "@/lib/rooms";
import type { AssignedRoomGuest } from "@/lib/rsvp-types";

/** Keep only what the room list shows, so password hashes never reach the browser. */
function toRoomGuest(guest: AssignedRoomGuest): AssignedRoomGuest {
  return {
    id: guest.id,
    username: guest.username,
    userType: guest.userType,
    primaryGuestName: guest.primaryGuestName,
    secondaryGuestName: guest.secondaryGuestName,
    tertiaryGuestName: guest.tertiaryGuestName,
    roomOfferStatus: guest.roomOfferStatus,
    wantsFridayNight: guest.wantsFridayNight,
    wantsSaturdayNight: guest.wantsSaturdayNight,
    wantsSundayNight: guest.wantsSundayNight,
  };
}

export default async function AdminPage() {
  await requireAdminAuth();

  const guests = await db.rsvpGuest.findMany({
    orderBy: { createdAt: "desc" },
    include: {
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

  const oldestFirst = guests.toReversed();
  const roomOffers = ROOMS.map((room) => ({
    ...room,
    assignedGuests: oldestFirst.filter((guest) => guest.roomId === room.id).map(toRoomGuest),
    declinedByGuests: oldestFirst
      .filter((guest) => guest.lastRejectedRoomId === room.id && guest.roomId !== room.id)
      .map(toRoomGuest),
  }));

  return (
    <main className="min-h-screen bg-[#1a2332] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <AdminDashboardTabs
          initialRoomOffers={roomOffers}
          initialGuests={guests.map((guest) => ({
            id: guest.id,
            username: guest.username,
            userType: guest.userType,
            primaryGuestName: guest.primaryGuestName,
            secondaryGuestName: guest.secondaryGuestName,
            tertiaryGuestName: guest.tertiaryGuestName,
            acceptanceStatus: guest.acceptanceStatus,
            primaryAcceptanceStatus: guest.primaryAcceptanceStatus,
            secondaryAcceptanceStatus: guest.secondaryAcceptanceStatus,
            tertiaryAcceptanceStatus: guest.tertiaryAcceptanceStatus,
            respondedAt: guest.respondedAt?.toISOString() ?? null,
            childCount: guest.children.length,
            children: guest.children,
            email: guest.email,
            primaryDietary: guest.primaryDietary,
            primaryDietaryNotes: guest.primaryDietaryNotes,
            secondaryDietary: guest.secondaryDietary,
            secondaryDietaryNotes: guest.secondaryDietaryNotes,
            tertiaryDietary: guest.tertiaryDietary,
            tertiaryDietaryNotes: guest.tertiaryDietaryNotes,
            dietaryAnswered: guest.dietaryAnswered,
            roomOfferStatus: guest.roomOfferStatus,
            roomName: findRoom(guest.roomId)?.name ?? null,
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
