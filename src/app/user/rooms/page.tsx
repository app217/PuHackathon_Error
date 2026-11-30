import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoomsExplorer } from "@/components/rooms/RoomsExplorer";

export default async function UserRoomsPage() {
  const user = await requireRole(["STUDENT", "FACULTY"]);

  const rooms = await prisma.room.findMany({
    where: { isArchived: false },
    include: {
      features: true,
      bookings: {
        where: { status: { in: ["PENDING", "APPROVED"] } },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { roomNumber: "asc" },
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">All University Rooms</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Select date and time slot to inspect real-time room status colors and join booking queues
        </p>
      </div>
      <RoomsExplorer rooms={rooms} currentUserId={user.id} />
    </div>
  );
}