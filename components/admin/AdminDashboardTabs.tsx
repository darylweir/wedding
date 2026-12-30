"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AdminRoomManager from "@/components/admin/AdminRoomManager";
import AdminRoomOffers from "@/components/admin/AdminRoomOffers";
import AdminRsvpManager from "@/components/admin/AdminRsvpManager";
import { Button } from "@/components/ui/form";
import type { AdminGuest, AdminRoom, AdminRoomOffer } from "@/lib/rsvp-types";

type TabId = "rooms" | "guests" | "offers";

type AdminDashboardTabsProps = {
  initialRooms: AdminRoom[];
  initialRoomOffers: AdminRoomOffer[];
  initialGuests: AdminGuest[];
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
        <Button
          onClick={handleLogout}
          variant="outline"
          className="px-3 py-2 text-sm text-white"
          disabled={isLoggingOut}
        >
          {isLoggingOut ? "Logging out..." : "Log out"}
        </Button>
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
