"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getRoomSlotStatus, computeQueueDetails, RoomColorStatus } from "@/lib/booking-engine";
import { createBookingAction } from "@/actions/booking.actions";
import {
  Building2,
  Layers,
  Users,
  Calendar,
  Clock,
  Search,
  ListOrdered,
  X,
  CheckCircle2,
} from "lucide-react";

interface RoomRecord {
  id: string;
  roomNumber: string;
  building: string;
  floor: string;
  capacity: number;
  description: string | null;
  features: { name: string }[];
  bookings: any[];
}

const ALL_FEATURES = [
  "AC",
  "Non-AC",
  "Projector",
  "Smart Board",
  "Computer Lab",
  "Multimedia System",
  "Laboratory",
  "Whiteboard",
];

const cardColorClasses: Record<RoomColorStatus, string> = {
  WHITE: "bg-white border-slate-200 hover:border-indigo-400",
  GREEN: "bg-emerald-50/60 border-emerald-400 hover:border-emerald-600",
  YELLOW: "bg-amber-50/70 border-amber-400 hover:border-amber-600",
  RED: "bg-rose-50/70 border-rose-400 hover:border-rose-600",
};

const statusBadgeClasses: Record<RoomColorStatus, string> = {
  WHITE: "bg-slate-100 text-slate-700 border-slate-300",
  GREEN: "bg-emerald-100 text-emerald-800 border-emerald-300",
  YELLOW: "bg-amber-100 text-amber-800 border-amber-300",
  RED: "bg-rose-100 text-rose-800 border-rose-300",
};

export function RoomsExplorer({ rooms, currentUserId }: { rooms: RoomRecord[]; currentUserId?: string }) {
  const router = useRouter();

  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  }, []);

  const [selectedDate, setSelectedDate] = useState(tomorrowStr);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");
  const [searchQuery, setSearchQuery] = useState("");
  const [featureFilter, setFeatureFilter] = useState("ALL");

  const [detailRoom, setDetailRoom] = useState<any | null>(null);
  const [bookingRoom, setBookingRoom] = useState<any | null>(null);
  const [purpose, setPurpose] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const hasActiveUserRequest = (room: RoomRecord) => {
    if (!currentUserId || !Array.isArray(room.bookings)) return false;

    const reqStart = new Date(`${selectedDate}T${startTime}:00`).getTime();
    const reqEnd = new Date(`${selectedDate}T${endTime}:00`).getTime();
    const offsetMs = 6 * 60 * 60 * 1000;

    return room.bookings.some((b: any) => {
      if (String(b.userId) !== String(currentUserId)) return false;
      if (!["PENDING", "APPROVED"].includes(String(b.status || ""))) return false;

      const bDate = new Date(b.bookingDate).toISOString().split("T")[0];
      if (bDate !== selectedDate) return false;

      if (Number.isNaN(reqStart) || Number.isNaN(reqEnd)) return true;

      const bStart = new Date(b.startTime).getTime();
      const bEnd = new Date(b.endTime).getTime();
      if (Number.isNaN(bStart) || Number.isNaN(bEnd)) return true;

      const directOverlap = bStart < reqEnd && bEnd > reqStart;
      const shiftedOverlap = bStart + offsetMs < reqEnd && bEnd + offsetMs > reqStart;

      return directOverlap || shiftedOverlap;
    });
  };

  const queryStart = useMemo(() => new Date(`${selectedDate}T${startTime}:00`), [selectedDate, startTime]);
  const queryEnd = useMemo(() => new Date(`${selectedDate}T${endTime}:00`), [selectedDate, endTime]);

  const evaluatedRooms = useMemo(() => {
    return rooms
      .map((room) => {
        const dayBookings = room.bookings.filter((b) => {
          const bDate = new Date(b.bookingDate).toISOString().split("T")[0];
          return bDate === selectedDate;
        });
        const slotStatus = getRoomSlotStatus(dayBookings, queryStart, queryEnd);
        return { ...room, dayBookings, slotStatus };
      })
      .filter((r) => {
        const matchesText =
          r.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.building.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFeature =
          featureFilter === "ALL" || r.features.some((f) => f.name === featureFilter);
        return matchesText && matchesFeature;
      });
  }, [rooms, selectedDate, queryStart, queryEnd, searchQuery, featureFilter]);

  async function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingRoom) return;
    setSubmitting(true);
    try {
      const res = await createBookingAction({
        roomId: bookingRoom.id,
        bookingDate: selectedDate,
        startTime,
        endTime,
        purpose,
        description,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Booking request submitted!");
        setBookingRoom(null);
        setPurpose("");
        setDescription("");
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" /> Booking Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-600" /> Start Time
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-600" /> End Time
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-indigo-600" /> Search Room / Building
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g., 301 or Academic..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFeatureFilter("ALL")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                featureFilter === "ALL"
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All Facilities
            </button>
            {ALL_FEATURES.map((feat) => (
              <button
                key={feat}
                type="button"
                onClick={() => setFeatureFilter(feat)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  featureFilter === feat
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {feat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-white border border-slate-300 inline-block" /> Available
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-emerald-400 inline-block" /> 1 Pending
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-amber-400 inline-block" /> Queue Contention
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-rose-500 inline-block" /> Approved/Booked
            </span>
          </div>
        </div>
      </div>

      {evaluatedRooms.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          No rooms match your current search or facility filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {evaluatedRooms.map((room) => {
            const isBooked = room.slotStatus.color === "RED";
            const alreadyRequested = hasActiveUserRequest(room);

            return (
              <div
                key={room.id}
                onClick={() => {
                  if (!isBooked) {
                    setDetailRoom(room);
                  }
                }}
                className={`cursor-pointer rounded-2xl border-2 p-5 transition-all shadow-sm hover:shadow-md flex flex-col justify-between ${
                  cardColorClasses[room.slotStatus.color]
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">Room {room.roomNumber}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" /> {room.building}
                        <span>•</span>
                        <Layers className="w-3.5 h-3.5 text-slate-400" /> {room.floor}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${
                        statusBadgeClasses[room.slotStatus.color]
                      }`}
                    >
                      {room.slotStatus.label}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <Users className="w-4 h-4 text-indigo-600" />
                    <span>{room.capacity} Seats</span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {room.features.map((f) => (
                      <span
                        key={f.name}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/85 text-slate-700 border border-slate-200/80"
                      >
                        {f.name}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-slate-200/70 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isBooked) {
                        setDetailRoom(room);
                      }
                    }}
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
                  >
                    Room Details & Queue
                  </button>
                  <button
                    type="button"
                    disabled={isBooked || alreadyRequested}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isBooked && !alreadyRequested) {
                        setBookingRoom(room);
                      }
                    }}
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {isBooked
                      ? "Slot Booked"
                      : alreadyRequested
                      ? "Already Requested"
                      : room.slotStatus.pendingCount > 0
                      ? "Join Queue"
                      : "Request Booking"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {detailRoom && detailRoom.slotStatus?.color !== "RED" && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 border border-slate-200 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Room {detailRoom.roomNumber}</h2>
                <p className="text-xs text-slate-500">
                  {detailRoom.building} • {detailRoom.floor} • Capacity: {detailRoom.capacity} Seats
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRoom(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailRoom.description && (
              <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                {detailRoom.description}
              </p>
            )}

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <ListOrdered className="w-4 h-4 text-indigo-600" />
                Bookings & Queue on {selectedDate}
              </h3>
              <div className="space-y-2">
                {detailRoom.bookings.filter(
                  (b: any) => new Date(b.bookingDate).toISOString().split("T")[0] === selectedDate
                ).length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">No bookings scheduled for this date.</p>
                ) : (
                  detailRoom.bookings
                    .filter((b: any) => new Date(b.bookingDate).toISOString().split("T")[0] === selectedDate)
                    .map((b: any) => {
                      const q = computeQueueDetails(b, detailRoom.bookings);
                      return (
                        <div
                          key={b.id}
                          className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs bg-white"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {new Date(b.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                              {new Date(b.endTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{" "}
                              <span className="text-slate-400 font-normal">({b.bookingCode})</span>
                            </p>
                            <p className="text-slate-500 mt-0.5">{b.purpose}</p>
                          </div>
                          <div className="text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                              {b.status}
                            </span>
                            {b.status === "PENDING" && (
                              <p className="text-[11px] font-semibold text-indigo-600 mt-1">
                                Queue #{q.serialNumber}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailRoom(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              {detailRoom.slotStatus?.color === "RED" ? (
                <span className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200 cursor-not-allowed">
                  Slot Booked
                </span>
              ) : hasActiveUserRequest(detailRoom) ? (
                <span className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-200 cursor-not-allowed">
                  Already Requested
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailRoom;
                    setDetailRoom(null);
                    if (target?.slotStatus?.color !== "RED" && !hasActiveUserRequest(target)) {
                      setBookingRoom(target);
                    }
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  Book This Room
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {bookingRoom && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Request Room {bookingRoom.roomNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedDate} • {startTime} - {endTime}
                </p>
              </div>
              <CheckCircle2 className="w-5 h-5 text-indigo-600" />
            </div>

            <form onSubmit={handleBookingSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Booking Purpose / Reason *
                </label>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g., Department Seminar or Study Group"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Additional Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Any equipment or setup details..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBookingRoom(null)}
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60"
                >
                  {submitting ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}