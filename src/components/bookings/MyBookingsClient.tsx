"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { cancelOwnBookingAction } from "@/actions/booking.actions";
import { Trash2, AlertTriangle, ListOrdered, MessageSquareWarning, Repeat } from "lucide-react";

function isRecurringBooking(b: any): boolean {
  return Boolean(b?.recurringGroupId) || /^\[Semester Recurring/i.test(String(b?.purpose || ""));
}

function getRecurringSeriesKey(b: any): string {
  if (b?.recurringGroupId) return String(b.recurringGroupId);
  const cleanPurpose = String(b?.purpose || "").replace(/^\[Semester Recurring[^\]]*\]\s*/i, "").trim();
  return `${b?.room?.id || b?.roomId || "room"}::${cleanPurpose || "recurring"}`;
}

export function MyBookingsClient({
  bookings,
  userRole,
}: {
  bookings: any[];
  userRole?: string;
}) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<any | null>(null);
  const [viewFilter, setViewFilter] = useState<"ALL" | "SINGLE" | "RECURRING">("ALL");

  const showRecurringSplit = userRole !== "STUDENT";

  const { singleBookings, recurringBookings, recurringGroups } = useMemo(() => {
    const single: any[] = [];
    const recurring: any[] = [];
    const groupsMap = new Map<string, any[]>();

    for (const b of bookings || []) {
      if (isRecurringBooking(b)) {
        recurring.push(b);
        const key = getRecurringSeriesKey(b);
        const existing = groupsMap.get(key) || [];
        existing.push(b);
        groupsMap.set(key, existing);
      } else {
        single.push(b);
      }
    }

    const groups = Array.from(groupsMap.entries()).map(([key, items]) => {
      const sorted = [...items].sort(
        (a, b) => new Date(a.bookingDate).getTime() - new Date(b.bookingDate).getTime()
      );
      const first = sorted[0];
      const title =
        String(first?.purpose || "")
          .replace(/^\[Semester Recurring[^\]]*\]\s*/i, "")
          .trim() || "Semester Recurring Class";
      return {
        key,
        title,
        roomNumber: first?.room?.roomNumber || "",
        building: first?.room?.building || "",
        items: sorted,
      };
    });

    return {
      singleBookings: single,
      recurringBookings: recurring,
      recurringGroups: groups,
    };
  }, [bookings]);

  const activeFilter = showRecurringSplit ? viewFilter : "ALL";

  const visibleBookings = useMemo(() => {
    if (activeFilter === "SINGLE") return singleBookings;
    if (activeFilter === "RECURRING") return recurringBookings;
    return bookings || [];
  }, [activeFilter, bookings, singleBookings, recurringBookings]);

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

  function renderBookingRow(b: any) {
    const canCancel = b.status === "PENDING" || b.status === "APPROVED";
    const recurring = showRecurringSplit && isRecurringBooking(b);
    return (
      <tr key={b.id} className={recurring ? "bg-indigo-50/25 hover:bg-indigo-50/50" : "hover:bg-slate-50/60"}>
        <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span>{b.bookingCode}</span>
            {recurring && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-indigo-100 text-indigo-700 border border-indigo-200">
                <Repeat className="w-3 h-3" /> Recurring
              </span>
            )}
          </div>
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
            <span className="text-slate-400">&mdash;</span>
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
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Cancel
            </button>
          ) : (
            <span className="text-slate-400 text-[11px]">Locked</span>
          )}
        </td>
      </tr>
    );
  }

  return (
    <div className="space-y-4">
      {showRecurringSplit && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewFilter("ALL")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              viewFilter === "ALL"
                ? "bg-[#0B2545] text-white border-[#0B2545]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            All Bookings ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => setViewFilter("SINGLE")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              viewFilter === "SINGLE"
                ? "bg-[#0B2545] text-white border-[#0B2545]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            Single Bookings ({singleBookings.length})
          </button>
          {userRole !== "FACULTY" && (<button
            type="button"
            onClick={() => setViewFilter("RECURRING")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              viewFilter === "RECURRING"
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50"
            }`}
          >
            <Repeat className="w-3.5 h-3.5" /> Recurring Bookings ({recurringBookings.length})
          </button>
          )}
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          You have not made any room booking requests yet.
        </div>
      ) : activeFilter === "RECURRING" ? (
        recurringGroups.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
            No recurring bookings found.
          </div>
        ) : (
          <div className="space-y-4">
            {recurringGroups.map((group) => (
              <div
                key={group.key}
                className="bg-white border border-indigo-200/80 rounded-2xl shadow-sm overflow-hidden"
              >
                <div className="px-4 py-3 bg-indigo-50/70 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Repeat className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs font-bold text-slate-900">{group.title}</span>
                    <span className="text-[11px] text-slate-600">
                      &bull; Room {group.roomNumber} ({group.building})
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white text-indigo-700 border border-indigo-200">
                    {group.items.length} Session{group.items.length > 1 ? "s" : ""}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Booking ID</th>
                        <th className="py-3 px-4">Room</th>
                        <th className="py-3 px-4">Date &amp; Time</th>
                        <th className="py-3 px-4">Purpose</th>
                        <th className="py-3 px-4">Queue / Serial</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Admin Feedback</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {group.items.map((b) => renderBookingRow(b))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )
      ) : visibleBookings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          No single bookings found.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Booking ID</th>
                <th className="py-3.5 px-4">Room</th>
                <th className="py-3.5 px-4">Date &amp; Time</th>
                <th className="py-3.5 px-4">Purpose</th>
                <th className="py-3.5 px-4">Queue / Serial</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Admin Feedback</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleBookings.map((b) => renderBookingRow(b))}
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
