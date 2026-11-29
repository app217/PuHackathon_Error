import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRoomSlotStatus } from "@/lib/booking-engine";
import { DoorOpen, CheckCircle, Clock, Calendar, ArrowRight } from "lucide-react";

export default async function UserDashboardPage() {
  const user = await requireRole(["STUDENT", "FACULTY"]);

  const [rooms, myBookings] = await Promise.all([
    prisma.room.findMany({
      where: { isArchived: false },
      include: { features: true, bookings: true },
      orderBy: { roomNumber: "asc" },
    }),
    prisma.booking.findMany({
      where: { userId: user.id },
      include: { room: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const now = new Date();
  const nextTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  const availableNowCount = rooms.filter((r) => {
    const st = getRoomSlotStatus(r.bookings, now, nextTwoHours);
    return st.color === "WHITE";
  }).length;

  const pendingCount = myBookings.filter((b) => b.status === "PENDING").length;
  const approvedCount = myBookings.filter((b) => b.status === "APPROVED").length;

  const kpis = [
    { label: "Total Rooms", value: rooms.length, icon: DoorOpen, color: "text-indigo-600 bg-indigo-50" },
    { label: "Available Rooms", value: availableNowCount, icon: CheckCircle, color: "text-emerald-600 bg-emerald-50" },
    { label: "Pending Requests", value: pendingCount, icon: Clock, color: "text-amber-600 bg-amber-50" },
    { label: "Approved Bookings", value: approvedCount, icon: Calendar, color: "text-blue-600 bg-blue-50" },
  ];

  const statusBadge: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-800 border-amber-200",
    APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
    REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
    CANCELLED: "bg-slate-200 text-slate-700 border-slate-300",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Welcome, {user.name}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {user.department} • Check room slot availability and track your booking queue
          </p>
        </div>
        <Link
          href="/user/rooms"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
        >
          Browse & Book Rooms <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{k.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{k.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${k.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900">My Recent Bookings</h3>
          <Link href="/user/my-bookings" className="text-xs font-semibold text-indigo-600 hover:underline">
            View all →
          </Link>
        </div>

        {myBookings.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">No recent bookings found.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {myBookings.slice(0, 5).map((b) => (
              <div key={b.id} className="py-3 flex items-center justify-between text-xs gap-4">
                <div>
                  <p className="font-semibold text-slate-900">
                    Room {b.room.roomNumber} — {b.purpose}
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    {b.bookingCode} • {new Date(b.bookingDate).toISOString().split("T")[0]}
                  </p>
                  {b.adminFeedback && (
                    <p className="text-[11px] text-rose-600 mt-0.5">Feedback: {b.adminFeedback}</p>
                  )}
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full font-semibold border shrink-0 ${
                    statusBadge[b.status] || "bg-slate-100 text-slate-800 border-slate-200"
                  }`}
                >
                  {b.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}