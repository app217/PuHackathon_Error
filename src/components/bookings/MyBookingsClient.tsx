"use client";

import { useState } from "react";
import { toast } from "sonner";
import { cancelOwnBookingAction } from "@/actions/booking.actions";
import { Trash2, AlertTriangle, ListOrdered, MessageSquareWarning } from "lucide-react";

export function MyBookingsClient({ bookings }: { bookings: any[] }) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<any | null>(null);

  async function handleConfirmCancel() {
    if (!confirmTarget) return;
    setCancellingId(confirmTarget.id);
    const res = await cancelOwnBookingAction(confirmTarget.id);
    setCancellingId(null);
    setConfirmTarget(null);

    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(`Booking ${confirmTarget.bookingCode} cancelled and queue updated.`);
    }
  }

  const statusStyle: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-800 border-amber-200",
    APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
    REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
    CANCELLED: "bg-slate-200 text-slate-700 border-slate-300",
  };

  return (
    <div className="space-y-4">
      {bookings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          You have not made any room booking requests yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Booking ID</th>
                <th className="py-3.5 px-4">Room</th>
                <th className="py-3.5 px-4">Date & Time</th>
                <th className="py-3.5 px-4">Purpose</th>
                <th className="py-3.5 px-4">Queue / Serial</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Admin Feedback</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {bookings.map((b) => {
                const canCancel = b.status === "PENDING" || b.status === "APPROVED";
                return (
                  <tr key={b.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                      {b.bookingCode}
                      <div className="text-[10px] font-sans text-slate-400 font-normal">
                        Req: {new Date(b.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      Room {b.room.roomNumber}
                      <div className="text-[11px] text-slate-500 font-normal">{b.room.building}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      <div className="font-medium">{new Date(b.bookingDate).toISOString().split("T")[0]}</div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(b.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                        {new Date(b.endTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 max-w-[200px]">{b.purpose}</td>
                    <td className="py-3.5 px-4">
                      {b.status === "PENDING" && b.queueInfo?.serialNumber ? (
                        <div className="inline-flex flex-col bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg">
                          <span className="font-bold text-indigo-700 flex items-center gap-1">
                            <ListOrdered className="w-3.5 h-3.5" /> Serial #{b.queueInfo.serialNumber}
                          </span>
                          <span className="text-[10px] text-indigo-600">
                            {b.queueInfo.aheadCount} ahead of you
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                          statusStyle[b.status] || ""
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-[220px]">
                      {b.adminFeedback ? (
                        <div className="p-2 rounded-lg bg-rose-50 border border-rose-100 text-rose-800 flex items-start gap-1.5">
                          <MessageSquareWarning className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                          <span>{b.adminFeedback}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">No feedback</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {canCancel ? (
                        <button
                          onClick={() => setConfirmTarget(b)}
                          disabled={cancellingId === b.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Cancel
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Locked</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-base text-slate-900">Cancel Booking Request?</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to cancel <strong>{confirmTarget.bookingCode}</strong> for{" "}
              <strong>Room {confirmTarget.room.roomNumber}</strong>? Queue serial numbers for overlapping requests will be recalculated automatically.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700"
              >
                Keep Booking
              </button>
              <button
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}