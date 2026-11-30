"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { clearFixedRoutineBookingsAction } from "@/actions/booking.actions";
import { AdminBookingActions } from "./AdminBookingActions";

export function AdminBookingsClient({ bookings }: { bookings: any[] }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"REQUESTS" | "FIXED">("REQUESTS");
  const [clearingFixed, setClearingFixed] = useState(false);

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [roomFilter, setRoomFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");

  const fixedBookings = useMemo(
    () => bookings.filter((b) => String(b.purpose || "").startsWith("[Fixed Class]")),
    [bookings]
  );

  const requestBookings = useMemo(
    () => bookings.filter((b) => !String(b.purpose || "").startsWith("[Fixed Class]")),
    [bookings]
  );

  const tabSource = activeTab === "FIXED" ? fixedBookings : requestBookings;

  async function handleClearFixed() {
    if (!confirm(`Delete all ${fixedBookings.length} fixed routine booking slots?`)) return;
    setClearingFixed(true);
    try {
      const res: any = await clearFixedRoutineBookingsAction();
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(`Cleared ${res?.deletedCount ?? 0} fixed routine slots.`);
        router.refresh();
      }
    } finally {
      setClearingFixed(false);
    }
  }

  const uniqueRooms = useMemo(() => {
    const map = new Map<string, string>();
    tabSource.forEach((b) => map.set(b.room.id, b.room.roomNumber));
    return Array.from(map.entries());
  }, [tabSource]);

  const filtered = useMemo(() => {
    return tabSource.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (roleFilter !== "ALL" && b.user.role !== roleFilter) return false;
      if (roomFilter !== "ALL" && b.roomId !== roomFilter) return false;
      if (dateFilter && new Date(b.bookingDate).toISOString().split("T")[0] !== dateFilter) return false;
      if (deptFilter && !b.user.department.toLowerCase().includes(deptFilter.toLowerCase())) return false;
      return true;
    });
  }, [tabSource, statusFilter, roleFilter, roomFilter, dateFilter, deptFilter]);

  return (
    <div className="space-y-4">
      {/* Top Tab Bar: Booking Requests vs Fixed Routine */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setActiveTab("REQUESTS");
              setRoomFilter("ALL");
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === "REQUESTS"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Booking Requests ({requestBookings.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("FIXED");
              setRoomFilter("ALL");
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === "FIXED"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Fixed Routine ({fixedBookings.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">
            Showing <strong>{filtered.length}</strong> of <strong>{tabSource.length}</strong>
          </span>
          {activeTab === "FIXED" && fixedBookings.length > 0 && (
            <button
              type="button"
              disabled={clearingFixed}
              onClick={handleClearFixed}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 disabled:opacity-50"
            >
              {clearingFixed ? "Clearing..." : `Clear Fixed Routine (${fixedBookings.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Room</label>
          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
          >
            <option value="ALL">All Rooms</option>
            {uniqueRooms.map(([id, num]) => (
              <option key={id} value={id}>
                Room {num}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">User Type</label>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
          >
            <option value="ALL">Student & Faculty</option>
            <option value="STUDENT">Student</option>
            <option value="FACULTY">Faculty</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Department</label>
          <input
            type="text"
            placeholder="Filter department..."
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Booking Date</label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3.5 px-4">ID & Queue</th>
              <th className="py-3.5 px-4">Requester</th>
              <th className="py-3.5 px-4">Room & Slot</th>
              <th className="py-3.5 px-4">Reason</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Admin Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                  {activeTab === "REQUESTS"
                    ? "No booking requests found for the selected filters."
                    : "No fixed routine slots found."}
                </td>
              </tr>
            ) : (
              filtered.map((b) => {
                const isFixed = String(b.purpose || "").startsWith("[Fixed Class]");
                return (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-mono font-bold text-slate-900">{b.bookingCode}</p>
                      {isFixed ? (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                          Fixed Routine
                        </span>
                      ) : b.queueInfo?.serialNumber ? (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold text-[10px]">
                          Queue #{b.queueInfo.serialNumber}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400">No queue</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">{b.user.fullName}</p>
                      <p className="text-[11px] text-slate-500">
                        {b.user.role} {b.user.studentId ? `(${b.user.studentId})` : ""} • {b.user.department}
                      </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          (b.user?.approvedCancelCount ?? 0) >= 2
                            ? "bg-rose-100 text-rose-800 border border-rose-200"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        Approved Cancels: {b.user?.approvedCancelCount ?? 0}
                      </span>
                      {b.user?.isBlocked && (
                        <span className="inline-block px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                          BANNED
                        </span>
                      )}
                    </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-800">Room {b.room.roomNumber}</p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(b.bookingDate).toISOString().split("T")[0]} (
                        {new Date(b.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                        {new Date(b.endTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[230px] text-slate-700">
                      {b.purpose}
                      {b.adminFeedback && (
                        <p className="text-[11px] text-rose-600 mt-1">Feedback: {b.adminFeedback}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-800">
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <AdminBookingActions booking={b} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}