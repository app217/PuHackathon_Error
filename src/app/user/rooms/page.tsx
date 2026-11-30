import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoomsExplorer } from "@/components/rooms/RoomsExplorer";

export default async function UserRoomsPage() {
  const user = await requireRole(["STUDENT", "FACULTY"]);

  const rawRooms = await prisma.room.findMany({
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

  // Hide other users' purpose/description so privacy is preserved; only show status & queue info
  const rooms = rawRooms.map((room) => ({
    ...room,
    bookings: room.bookings.map((b) => {
      const isMine = String(b.userId) === String(user.id);
      return {
        ...b,
        purpose: isMine ? b.purpose : "Reserved Slot",
        description: isMine ? b.description : null,
      };
    }),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">All University Rooms</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select a room to pick available slots or custom time, join live queues, or book recurring sessions
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          {user.role === "FACULTY"
            ? "Faculty Mode: Instant Approval (Semester Recurring -> Admin)"
            : "Student Mode: Queue & Admin Approval"}
        </span>
      </div>
      <RoomsExplorer rooms={rooms} currentUserId={user.id} currentUserRole={user.role} />
    </div>
  );
}