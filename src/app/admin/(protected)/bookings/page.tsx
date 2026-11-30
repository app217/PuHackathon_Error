import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { computeQueueDetails } from "@/lib/booking-engine";
import { AdminBookingsClient } from "@/components/admin/AdminBookingsClient";

export default async function AdminBookingsPage() {
  await requireRole(["ADMIN", "STAFF"]);

  const bookings = await prisma.booking
    .findMany({
      include: {
        room: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
            department: true,
            studentId: true,
            isBlocked: true,
            blockedUntil: true,
            approvedCancelCount: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })
    .catch(() => []);

  const enriched = bookings.map((b: any) => ({
    ...b,
    queueInfo: computeQueueDetails(b, bookings),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Manage Bookings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Approve or reject pending booking requests and monitor queue serials
        </p>
      </div>

      <AdminBookingsClient bookings={enriched} />
    </div>
  );
}


