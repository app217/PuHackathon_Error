import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireRole(["ADMIN"]);

  let totalRooms = 0;
  let totalBookings = 0;
  let pendingBookings = 0;
  let approvedBookings = 0;

  try {
    const [roomsCount, bookingsCount, allBookings] = await Promise.all([
      prisma.room.count({ where: { isArchived: false } }),
      prisma.booking.count(),
      prisma.booking.findMany({ select: { status: true } }),
    ]);
    totalRooms = roomsCount;
    totalBookings = bookingsCount;
    pendingBookings = allBookings.filter((b) => String(b.status).toUpperCase() === "PENDING").length;
    approvedBookings = allBookings.filter((b) => String(b.status).toUpperCase() === "APPROVED").length;
  } catch (err) {
    console.error("Admin dashboard stats error:", err);
  }

  const stats = [
    { label: "Total Rooms", value: totalRooms },
    { label: "Total Bookings", value: totalBookings },
    { label: "Pending Approvals", value: pendingBookings },
    { label: "Approved Bookings", value: approvedBookings },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Admin Dashboard</h2>
        <p className="text-xs text-slate-500 mt-0.5">Overview of rooms, bookings, and approval queues</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}