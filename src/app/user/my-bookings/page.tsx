import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeQueueDetails } from "@/lib/booking-engine";
import { MyBookingsClient } from "@/components/bookings/MyBookingsClient";

export default async function MyBookingsPage() {
  const user = await requireRole(["STUDENT", "FACULTY"]);

  const [myBookings, allPending] = await Promise.all([
    prisma.booking.findMany({
      where: { userId: user.id },
      include: { room: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.booking.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const enriched = myBookings.map((b) => ({
    ...b,
    queueInfo: computeQueueDetails(b, allPending),
  }));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">My Bookings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Track queue serial numbers, view admin feedback, or cancel upcoming requests
        </p>
      </div>
      <MyBookingsClient bookings={enriched} userRole={user.role} />
    </div>
  );
}
