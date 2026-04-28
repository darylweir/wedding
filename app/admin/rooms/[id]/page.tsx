import { notFound } from "next/navigation";
import AdminRoomEditor from "@/components/admin/AdminRoomEditor";
import { requireAdminAuth } from "@/lib/admin-auth";
import { db } from "@/lib/db";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminRoomEditPage({ params }: PageProps) {
  await requireAdminAuth();

  const { id } = await params;
  const room = await db.room.findUnique({
    where: { id },
    include: {
      assignedGuests: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          username: true,
          userType: true,
          primaryGuestName: true,
          secondaryGuestName: true,
        },
      },
      _count: {
        select: {
          assignedGuests: true,
        },
      },
    },
  });

  if (!room) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#1a2332] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <AdminRoomEditor
          room={{
            id: room.id,
            name: room.name,
            floor: room.floor,
            hasEnsuiteBathroom: room.hasEnsuiteBathroom,
            bedType: room.bedType,
            allowsCampBedsForChildren: room.allowsCampBedsForChildren,
            assignmentLimit: room.assignmentLimit,
            assignedCount: room._count.assignedGuests,
            assignedGuests: room.assignedGuests,
          }}
        />
      </div>
    </main>
  );
}
