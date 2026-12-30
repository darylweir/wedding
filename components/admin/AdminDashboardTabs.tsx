"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AdminRoomManager from "@/components/admin/AdminRoomManager";
import AdminRoomOffers from "@/components/admin/AdminRoomOffers";
import AdminRsvpManager from "@/components/admin/AdminRsvpManager";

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

type RoomOfferGuest = {
  id: string;
  username: string;
  userType: "SINGLE" | "COUPLE" | "SINGLE_WITH_PLUS_ONE";
  primaryGuestName: string;
  secondaryGuestName: string | null;
  roomOfferStatus: "NONE" | "OFFERED" | "ACCEPTED" | "REJECTED";
  wantsFridayNight: boolean | null;
  wantsSaturdayNight: boolean | null;
  wantsSundayNight: boolean | null;
};

type RoomOffer = {
  id: string;
  name: string;
  floor: number;
  bedType: string;
  assignmentLimit: number;
  assignedGuests: RoomOfferGuest[];
  declinedByGuests: Array<{
    id: string;
    username: string;
    userType: "SINGLE" | "COUPLE" | "SINGLE_WITH_PLUS_ONE";
    primaryGuestName: string;
    secondaryGuestName: string | null;
    roomOfferStatus: "NONE" | "OFFERED" | "ACCEPTED" | "REJECTED";
  }>;
};

type Guest = {
  id: string;
  username: string;
  inviteCode: string;
  userType: "SINGLE" | "COUPLE" | "SINGLE_WITH_PLUS_ONE";
  primaryGuestName: string;
  secondaryGuestName: string | null;
  acceptanceStatus: "PENDING" | "ACCEPTED" | "DECLINED";
  primaryAcceptanceStatus: "PENDING" | "ACCEPTED" | "DECLINED";
  secondaryAcceptanceStatus: "PENDING" | "ACCEPTED" | "DECLINED" | null;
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

type TabId = "rooms" | "guests" | "offers";

type AdminDashboardTabsProps = {
  initialRooms: Room[];
  initialRoomOffers: RoomOffer[];
  initialGuests: Guest[];
};

export default function AdminDashboardTabs({
  initialRooms,
  initialRoomOffers,
  initialGuests,
}: AdminDashboardTabsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = useMemo<TabId>(() => {
    const tab = searchParams.get("tab");
    if (tab === "rooms" || tab === "offers") return tab;
    return "guests";
  }, [searchParams]);
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);

    try {
      await fetch("/api/admin/logout", { method: "POST" });
      router.replace("/admin/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-serif italic text-white">Admin</h1>
        <button
          type="button"
          onClick={handleLogout}
          className="rounded-md border border-white/30 px-3 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-50"
          disabled={isLoggingOut}
        >
          {isLoggingOut ? "Logging out..." : "Log out"}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("guests")}
          className={`rounded-md px-4 py-2 text-sm font-medium ${
            activeTab === "guests"
              ? "border border-white/40 bg-white/20 text-white"
              : "border border-white/30 text-white hover:bg-white/10"
          }`}
        >
          Guests (RSVPs)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("rooms")}
          className={`rounded-md px-4 py-2 text-sm font-medium ${
            activeTab === "rooms"
              ? "border border-white/40 bg-white/20 text-white"
              : "border border-white/30 text-white hover:bg-white/10"
          }`}
        >
          Rooms
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("offers")}
          className={`rounded-md px-4 py-2 text-sm font-medium ${
            activeTab === "offers"
              ? "border border-white/40 bg-white/20 text-white"
              : "border border-white/30 text-white hover:bg-white/10"
          }`}
        >
          Room offers
        </button>
      </div>

      {activeTab === "rooms" ? (
        <AdminRoomManager initialRooms={initialRooms} />
      ) : activeTab === "offers" ? (
        <AdminRoomOffers initialRooms={initialRoomOffers} />
      ) : (
        <AdminRsvpManager initialGuests={initialGuests} />
      )}
    </div>
  );
}
