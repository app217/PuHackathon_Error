"use client";

import { useState, useMemo } from "react";
import { AdminBookingActions } from "./AdminBookingActions";

export function AdminBookingsClient({ bookings }: { bookings: any[] }) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [roomFilter, setRoomFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");

  const uniqueRooms = useMemo(() => {
    const map = new Map<string, string>();
    bookings.forEach((b) => map.set(b.room.id, b.room.roomNumber));
    return Array.from(map.entries());
  }, [bookings]);

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (roleFilter !== "ALL" && b.user.role !== roleFilter) return false;
      if (roomFilter !== "ALL" && b.roomId !== roomFilter) return false;
      if (dateFilter && new Date(b.bookingDate).toISOString().split("T")[0] !== dateFilter) return false;
      if (deptFilter && !b.user.department.toLowerCase().includes(deptFilter.toLowerCase())) return false;
      return true;
    });
  }, [bookings, statusFilter, roleFilter, roomFilter, dateFilter, deptFilter]);

  return (
    <div className="space-y-4">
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
            {filtered.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50/70">
                <td className="py-3.5 px-4">
                  <p className="font-mono font-bold text-slate-900">{b.bookingCode}</p>
                  {b.queueInfo?.serialNumber ? (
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
                </td>
                <td className="py-3.5 px-4">
                  <p className="font-semibold text-slate-800">Room {b.room.roomNumber}</p>
                  <p className="text-[11px] text-slate-500">
                    {new Date(b.bookingDate).toISOString().split("T")[0]} (
                    {new Date(b.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                    {new Date(b.endTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})
                  </p>
                </td>
                <td className="py-3.5 px-4 max-w-[210px] text-slate-700">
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}