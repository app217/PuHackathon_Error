import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminRoomsClient } from "@/components/admin/AdminRoomsClient";

export default async function AdminRoomsPage() {
  await requireRole(["ADMIN"]);

  const rooms = await prisma.room
    .findMany({
      where: { isArchived: false },
      include: { features: true },
      orderBy: [{ building: "asc" }, { roomNumber: "asc" }],
    })
    .catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Manage Rooms</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Add new rooms, update room capacities and amenities, or remove rooms
        </p>
      </div>

      <AdminRoomsClient rooms={rooms} />
    </div>
  );
}