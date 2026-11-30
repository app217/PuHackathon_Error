import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireRole(["ADMIN", "STAFF"]);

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

  const isStaff = user.role === "STAFF";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-[#0B2545]">
            {isStaff ? "Staff Dashboard" : "Admin Dashboard"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isStaff
              ? "Booking moderation, room viewing, and student/faculty account oversight"
              : "Overview of rooms, bookings, staff accounts, and approval queues"}
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#0B2545]/10 text-[#0B2545] border border-[#0B2545]/20 w-fit">
          Logged in as {user.role}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 border-t-4 border-t-[#0B2545] bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="text-2xl font-bold text-[#0B2545] mt-1">{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
