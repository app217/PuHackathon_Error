"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getRoomSlotStatus, computeQueueDetails, isOverlapping } from "@/lib/booking-engine";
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
  LayoutGrid,
  CalendarRange,
  Repeat,
  Sparkles,
  ShieldCheck,
} from "lucide-react";

interface RoomRecord {
  id: string;
  roomNumber: string;
  building: string;
  floor: string;
  capacity: number;
  category?: string | null;
  bufferMinutes?: number;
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

const CATEGORY_FILTERS = [
  { value: "ALL", label: "All Categories" },
  { value: "CLASSROOM", label: "Classroom" },
  { value: "LAB", label: "Lab" },
  { value: "SEMINAR", label: "Seminar" },
] as const;

const QUICK_SLOTS = [
  { label: "08:00 - 10:00", start: "08:00", end: "10:00" },
  { label: "10:00 - 12:00", start: "10:00", end: "12:00" },
  { label: "12:00 - 14:00", start: "12:00", end: "14:00" },
  { label: "14:00 - 16:00", start: "14:00", end: "16:00" },
  { label: "16:00 - 18:00", start: "16:00", end: "18:00" },
];

const WEEKDAYS = [
  { label: "Sun", value: 0, defaultStart: "15:00", defaultEnd: "17:00" },
  { label: "Mon", value: 1, defaultStart: "10:00", defaultEnd: "11:00" },
  { label: "Tue", value: 2, defaultStart: "09:00", defaultEnd: "10:30" },
  { label: "Wed", value: 3, defaultStart: "09:00", defaultEnd: "10:30" },
  { label: "Thu", value: 4, defaultStart: "11:00", defaultEnd: "12:30" },
  { label: "Fri", value: 5, defaultStart: "09:00", defaultEnd: "10:30" },
  { label: "Sat", value: 6, defaultStart: "09:00", defaultEnd: "10:30" },
];

const TIMELINE_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

export function RoomsExplorer({
  rooms,
  currentUserId,
  currentUserRole = "STUDENT",
}: {
  rooms: RoomRecord[];
  currentUserId?: string;
  currentUserRole?: string;
}) {
  const router = useRouter();

  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  }, []);

  const [selectedDate, setSelectedDate] = useState(tomorrowStr);
  const [searchQuery, setSearchQuery] = useState("");
  const [featureFilter, setFeatureFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "CLASSROOM" | "LAB" | "SEMINAR">("ALL");
  const [minCapacity, setMinCapacity] = useState<number>(0);
  const [viewMode, setViewMode] = useState<"GRID" | "TIMELINE">("GRID");

  const [detailRoom, setDetailRoom] = useState<any | null>(null);
  const [bookingRoom, setBookingRoom] = useState<any | null>(null);

  const [modalDate, setModalDate] = useState(tomorrowStr);
  const [slotMode, setSlotMode] = useState<"PRESET" | "CUSTOM">("PRESET");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:00");

  // Faculty Semester Recurring options (sent to Admin for approval)
  const [isSemesterRecurring, setIsSemesterRecurring] = useState(false);
  const [repeatWeeks, setRepeatWeeks] = useState<number>(12);
  const [repeatDaysOfWeek, setRepeatDaysOfWeek] = useState<number[]>([6, 1, 4]); // Sat, Mon, Thu
  const [dayTimeMap, setDayTimeMap] = useState<Record<number, { startTime: string; endTime: string }>>({
    0: { startTime: "15:00", endTime: "17:00" },
    1: { startTime: "10:00", endTime: "11:00" },
    2: { startTime: "09:00", endTime: "10:30" },
    3: { startTime: "09:00", endTime: "10:30" },
    4: { startTime: "11:00", endTime: "12:30" },
    5: { startTime: "09:00", endTime: "10:30" },
    6: { startTime: "09:00", endTime: "10:30" },
  });

  const [purpose, setPurpose] = useState("");
  const [description, setDescription] = useState("");
  const [suggestedRooms, setSuggestedRooms] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setModalDate(selectedDate);
  }, [selectedDate]);

  function getBookingsForDate(room: RoomRecord, dateStr: string) {
    return (room.bookings || []).filter((b: any) => {
      const bDate = new Date(b.bookingDate).toISOString().split("T")[0];
      return bDate === dateStr && ["PENDING", "APPROVED"].includes(String(b.status || ""));
    });
  }

  function hasCurrentUserRequestedWindow(
    room: RoomRecord,
    dateStr: string,
    sTime: string,
    eTime: string
  ) {
    if (!currentUserId) return false;
    const reqStart = new Date(`${dateStr}T${sTime}:00`);
    const reqEnd = new Date(`${dateStr}T${eTime}:00`);
    if (Number.isNaN(reqStart.getTime()) || Number.isNaN(reqEnd.getTime())) return false;

    const dayBookings = getBookingsForDate(room, dateStr);
    return dayBookings.some((b: any) => {
      if (String(b.userId) !== String(currentUserId)) return false;
      return isOverlapping(reqStart, reqEnd, b.startTime, b.endTime, 0);
    });
  }

  function openBookingModalForRoom(room: RoomRecord, customStart?: string, customEnd?: string) {
    setBookingRoom(room);
    setModalDate(selectedDate);
    setSuggestedRooms([]);
    setIsSemesterRecurring(false);

    const dayBookings = getBookingsForDate(room, selectedDate);

    if (customStart && customEnd) {
      setSlotMode("CUSTOM");
      setStartTime(customStart);
      setEndTime(customEnd);
      return;
    }

    const firstFree = QUICK_SLOTS.find((slot) => {
      const st = getRoomSlotStatus(
        dayBookings,
        new Date(`${selectedDate}T${slot.start}:00`),
        new Date(`${selectedDate}T${slot.end}:00`),
        0
      );
      const mine = hasCurrentUserRequestedWindow(room, selectedDate, slot.start, slot.end);
      return st.color !== "RED" && !mine;
    });

    if (firstFree) {
      setSlotMode("PRESET");
      setStartTime(firstFree.start);
      setEndTime(firstFree.end);
    } else {
      setSlotMode("CUSTOM");
      setStartTime("08:00");
      setEndTime("10:00");
    }
  }

  const filteredRooms = useMemo(() => {
    return rooms
      .map((room) => {
        const dayBookings = getBookingsForDate(room, selectedDate);
        return { ...room, dayBookings };
      })
      .filter((r) => {
        const matchesText =
          r.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.building.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFeature =
          featureFilter === "ALL" || r.features.some((f) => f.name === featureFilter);
        const matchesCategory =
          categoryFilter === "ALL" || String(r.category || "CLASSROOM").toUpperCase() === categoryFilter;
        const matchesCap = r.capacity >= minCapacity;
        return matchesText && matchesFeature && matchesCategory && matchesCap;
      });
  }, [rooms, selectedDate, searchQuery, featureFilter, categoryFilter, minCapacity]);

  function timeToMinutes(t: string): number | null {
    const match = /^(\d{1,2}):(\d{2})$/.exec(String(t || "").trim());
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
      return null;
    }
    return h * 60 + m;
  }

  function minutesToTime(totalMins: number): string {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMins));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function handleStartTimeChange(nextStart: string) {
    setStartTime(nextStart);
    const startM = timeToMinutes(nextStart);
    const endM = timeToMinutes(endTime);
    if (startM !== null) {
      if (endM === null || endM <= startM) {
        const suggestedEnd =
          startM + 60 <= 23 * 60 + 59 ? startM + 60 : Math.min(23 * 60 + 59, startM + 30);
        setEndTime(minutesToTime(suggestedEnd));
      }
    }
  }

  const isCustomTimeInvalid = useMemo(() => {
    const s = timeToMinutes(startTime);
    const e = timeToMinutes(endTime);
    return s !== null && e !== null && s >= e;
  }, [startTime, endTime]);

  const modalDayBookings = useMemo(() => {
    if (!bookingRoom) return [];
    return getBookingsForDate(bookingRoom, modalDate);
  }, [bookingRoom, modalDate]);

  const selectedSlotCheck = useMemo(() => {
    if (!bookingRoom) return null;
    const s = new Date(`${modalDate}T${startTime}:00`);
    const e = new Date(`${modalDate}T${endTime}:00`);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || s >= e) {
      return {
        isApprovedBooked: false,
        alreadyRequestedByMe: false,
        pendingQueueCount: 0,
        invalidRange: true,
        conflictBooking: null,
        nextFreeStart: null,
      };
    }

    const alreadyRequestedByMe = hasCurrentUserRequestedWindow(
      bookingRoom,
      modalDate,
      startTime,
      endTime
    );

    const approvedToday = modalDayBookings.filter((b: any) => b.status === "APPROVED");
    const conflictBooking = approvedToday.find((b: any) =>
      isOverlapping(s, e, b.startTime, b.endTime, 0)
    );

    const pendingInWindow = modalDayBookings.filter(
      (b: any) => b.status === "PENDING" && isOverlapping(s, e, b.startTime, b.endTime, 0)
    );

    if (conflictBooking) {
      const endDateObj = new Date(conflictBooking.endTime);
      const nextHH = String(endDateObj.getHours()).padStart(2, "0");
      const nextMM = String(endDateObj.getMinutes()).padStart(2, "0");
      return {
        isApprovedBooked: true,
        alreadyRequestedByMe,
        pendingQueueCount: pendingInWindow.length,
        invalidRange: false,
        conflictBooking,
        nextFreeStart: `${nextHH}:${nextMM}`,
      };
    }

    return {
      isApprovedBooked: false,
      alreadyRequestedByMe,
      pendingQueueCount: pendingInWindow.length,
      invalidRange: false,
      conflictBooking: null,
      nextFreeStart: null,
    };
  }, [bookingRoom, modalDate, startTime, endTime, modalDayBookings, currentUserId]);

  function toggleWeekday(dayVal: number) {
    setRepeatDaysOfWeek((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal]
    );
  }

  function updateDayTime(dayVal: number, field: "startTime" | "endTime", val: string) {
    setDayTimeMap((prev) => ({
      ...prev,
      [dayVal]: {
        startTime: prev[dayVal]?.startTime || "09:00",
        endTime: prev[dayVal]?.endTime || "10:30",
        [field]: val,
      },
    }));
  }

  async function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingRoom) return;

    if (selectedSlotCheck?.invalidRange) {
      toast.error("End time must be later than start time.");
      return;
    }
    if (selectedSlotCheck?.alreadyRequestedByMe) {
      toast.error("You have already requested this slot. Other users can still join the queue.");
      return;
    }
    if (selectedSlotCheck?.isApprovedBooked) {
      toast.error("This time slot is already approved/booked. Pick another time.");
      return;
    }

    setSubmitting(true);
    setSuggestedRooms([]);
    try {
      const res: any = await createBookingAction({
        roomId: bookingRoom.id,
        bookingDate: modalDate,
        startTime,
        endTime,
        purpose,
        description,
        isSemesterRecurring: currentUserRole === "FACULTY" ? isSemesterRecurring : false,
        repeatWeeks: currentUserRole === "FACULTY" && isSemesterRecurring ? repeatWeeks : 1,
        repeatDaysOfWeek: currentUserRole === "FACULTY" && isSemesterRecurring ? repeatDaysOfWeek : [],
        daySchedules:
          currentUserRole === "FACULTY" && isSemesterRecurring
            ? repeatDaysOfWeek.map((d) => ({
                dayOfWeek: d,
                startTime: dayTimeMap[d]?.startTime || startTime,
                endTime: dayTimeMap[d]?.endTime || endTime,
              }))
            : [],
      });

      if (res?.error) {
        toast.error(res.error);
        if (Array.isArray(res.suggestedRooms) && res.suggestedRooms.length > 0) {
          setSuggestedRooms(res.suggestedRooms);
        }
        return;
      }

      toast.success(
        res?.autoApproved
          ? "Booking auto-approved for Faculty!"
          : res?.sentToAdmin
          ? `Semester recurring request (${res.createdCount || 1} sessions) sent to Admin!`
          : "Booking request added to queue!"
      );
      setBookingRoom(null);
      setPurpose("");
      setDescription("");
      setIsSemesterRecurring(false);
      setRepeatWeeks(12);
      setSuggestedRooms([]);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Filter & View Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" /> Schedule Date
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
              <Users className="w-3.5 h-3.5 text-indigo-600" /> Min Capacity
            </label>
            <select
              value={minCapacity}
              onChange={(e) => setMinCapacity(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
            >
              <option value={0}>Any Capacity</option>
              <option value={30}>30+ Seats</option>
              <option value={50}>50+ Seats</option>
              <option value={80}>80+ Seats</option>
              <option value={100}>100+ Seats</option>
            </select>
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

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCategoryFilter(cat.value)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                categoryFilter === cat.value
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {cat.label}
            </button>
          ))}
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

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("GRID")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === "GRID"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("TIMELINE")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === "TIMELINE"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" /> Timeline Grid
            </button>
          </div>
        </div>
      </div>

      {/* Rooms Grid or Timeline */}
      {filteredRooms.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          No rooms match your current search, capacity, or facility filter.
        </div>
      ) : viewMode === "TIMELINE" ? (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Hourly Slot Schedule ({selectedDate})
            </h3>
            <span className="text-xs text-slate-500">Click any open or queueable slot</span>
          </div>
          <table className="w-full text-xs border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left p-3 font-bold text-slate-700 w-44">Room</th>
                {TIMELINE_HOURS.map((hr) => (
                  <th
                    key={hr}
                    className="p-2 text-center font-semibold text-slate-600 border-l border-slate-200"
                  >
                    {String(hr).padStart(2, "0")}:00
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRooms.map((room) => (
                <tr key={room.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="p-3 font-semibold text-slate-900">
                    <div>Room {room.roomNumber}</div>
                    <div className="text-[11px] font-normal text-slate-500">
                      {room.building} â€¢ {room.capacity} seats
                    </div>
                  </td>
                  {TIMELINE_HOURS.map((hr) => {
                    const hStart = `${String(hr).padStart(2, "0")}:00`;
                    const hEnd = `${String(hr + 1).padStart(2, "0")}:00`;
                    const cellStatus = getRoomSlotStatus(
                      room.dayBookings,
                      new Date(`${selectedDate}T${hStart}:00`),
                      new Date(`${selectedDate}T${hEnd}:00`),
                      0
                    );
                    const isApprovedSlot = cellStatus.color === "RED";
                    const mine = hasCurrentUserRequestedWindow(room, selectedDate, hStart, hEnd);

                    return (
                      <td
                        key={hr}
                        onClick={() => {
                          if (!isApprovedSlot && !mine) {
                            openBookingModalForRoom(room, hStart, hEnd);
                          }
                        }}
                        className={`p-2 text-center border-l border-slate-200 font-medium transition ${
                          isApprovedSlot
                            ? "bg-slate-100 text-slate-400 cursor-not-allowed line-through"
                            : mine
                            ? "bg-amber-50 text-amber-800 cursor-not-allowed"
                            : cellStatus.pendingCount > 0
                            ? "bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100 cursor-pointer"
                            : "bg-white text-slate-700 hover:bg-indigo-50 cursor-pointer"
                        }`}
                      >
                        {isApprovedSlot
                          ? "Booked"
                          : mine
                          ? "Mine"
                          : cellStatus.pendingCount > 0
                          ? `Q:${cellStatus.pendingCount}`
                          : "Open"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRooms.map((room) => {
            return (
              <div
                key={room.id}
                onClick={() => setDetailRoom(room)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white hover:border-indigo-300 p-5 transition-all shadow-sm hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-bold text-slate-900">Room {room.roomNumber}</h3>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                          {room.category || "CLASSROOM"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" /> {room.building}
                        <span>â€¢</span>
                        <Layers className="w-3.5 h-3.5 text-slate-400" /> {room.floor}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                      {room.capacity} Seats
                    </span>
                  </div>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {room.features.map((f) => (
                      <span
                        key={f.name}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 text-slate-700 border border-slate-200/80"
                      >
                        {f.name}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                      Slot Activity on {selectedDate}:
                    </p>
                    {room.dayBookings.length === 0 ? (
                      <p className="text-xs text-slate-500">All slots open today</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {room.dayBookings.map((b: any) => {
                          const q = computeQueueDetails(b, room.dayBookings);
                          const label =
                            b.status === "APPROVED" ? "Booked" : `Queue #${q.serialNumber}`;
                          return (
                            <span
                              key={b.id}
                              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200"
                            >
                              {new Date(b.startTime).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}{" "}
                              -{" "}
                              {new Date(b.endTime).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}{" "}
                              â€¢ {label}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDetailRoom(room);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
                  >
                    Day Schedule & Queue
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openBookingModalForRoom(room);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition"
                  >
                    {currentUserRole === "FACULTY" ? "Book / Recurring" : "Request Booking"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Room Schedule & Queue Modal */}
      {detailRoom && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 border border-slate-200 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Room {detailRoom.roomNumber}</h2>
                <p className="text-xs text-slate-500">
                  {detailRoom.building} â€¢ {detailRoom.floor} â€¢ Capacity: {detailRoom.capacity} Seats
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
                Slots & Queue on {selectedDate}
              </h3>
              <div className="space-y-2">
                {getBookingsForDate(detailRoom, selectedDate).length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    No bookings scheduled for this date. All times are open.
                  </p>
                ) : (
                  getBookingsForDate(detailRoom, selectedDate).map((b: any) => {
                    const q = computeQueueDetails(b, detailRoom.bookings);
                    const isMine = currentUserId && String(b.userId) === String(currentUserId);
                    return (
                      <div
                        key={b.id}
                        className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs bg-white"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {new Date(b.startTime).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            -{" "}
                            {new Date(b.endTime).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            <span className="text-slate-400 font-normal">({b.bookingCode})</span>
                          </p>
                          <p className="text-slate-500 mt-0.5">
                            {isMine ? b.purpose : "Purpose hidden for privacy"}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {b.status === "APPROVED" ? "Booked" : b.status}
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
              <button
                type="button"
                onClick={() => {
                  const target = detailRoom;
                  setDetailRoom(null);
                  openBookingModalForRoom(target);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
              >
                Select Time Slot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {bookingRoom && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Book Room {bookingRoom.roomNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  {bookingRoom.building} â€¢ {bookingRoom.capacity} Seats
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBookingRoom(null);
                  setSuggestedRooms([]);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {currentUserRole === "FACULTY" && (
              <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  {isSemesterRecurring
                    ? "Full-semester recurring requests are sent to Admin for approval."
                    : "Single session requests for open slots are auto-approved for Faculty."}
                </span>
              </div>
            )}

            <form onSubmit={handleBookingSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isSemesterRecurring ? "Start Date *" : "Date *"}
                  </label>
                  <input
                    type="date"
                    required
                    value={modalDate}
                    onChange={(e) => setModalDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Time Mode</label>
                  <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => setSlotMode("PRESET")}
                      className={`py-1 rounded-lg text-xs font-semibold transition ${
                        slotMode === "PRESET"
                          ? "bg-white text-indigo-600 shadow-sm"
                          : "text-slate-600"
                      }`}
                    >
                      Time Slots
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlotMode("CUSTOM")}
                      className={`py-1 rounded-lg text-xs font-semibold transition ${
                        slotMode === "CUSTOM"
                          ? "bg-white text-indigo-600 shadow-sm"
                          : "text-slate-600"
                      }`}
                    >
                      Custom Time
                    </button>
                  </div>
                </div>
              </div>

              {slotMode === "PRESET" ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-600" /> Select Time Slot
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {QUICK_SLOTS.map((slot) => {
                      const st = getRoomSlotStatus(
                        modalDayBookings,
                        new Date(`${modalDate}T${slot.start}:00`),
                        new Date(`${modalDate}T${slot.end}:00`),
                        0
                      );
                      const isApprovedBooked = st.color === "RED";
                      const requestedByMe = hasCurrentUserRequestedWindow(
                        bookingRoom,
                        modalDate,
                        slot.start,
                        slot.end
                      );
                      const isDisabled = isApprovedBooked || requestedByMe;
                      const isSelected = startTime === slot.start && endTime === slot.end;

                      const subLabel = isApprovedBooked
                        ? "Booked"
                        : requestedByMe
                        ? "Already Requested"
                        : st.pendingCount > 0
                        ? `Queue (${st.pendingCount} waiting)`
                        : "Available";

                      return (
                        <button
                          key={slot.label}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            setStartTime(slot.start);
                            setEndTime(slot.end);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition ${
                            isDisabled
                              ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                              : isSelected
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
                              : "bg-white border-slate-200 text-slate-800 hover:border-indigo-400"
                          }`}
                        >
                          <div className="text-xs font-bold">{slot.label}</div>
                          <div
                            className={`text-[10px] mt-0.5 ${
                              isDisabled
                                ? "text-slate-400"
                                : isSelected
                                ? "text-indigo-100"
                                : "text-slate-500"
                            }`}
                          >
                            {subLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Start Time *
                      </label>
                      <input
                        type="time"
                        step="60"
                        required
                        value={startTime}
                        onChange={(e) => handleStartTimeChange(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        End Time *
                      </label>
                      <input
                        type="time"
                        step="60"
                        min={startTime || undefined}
                        required
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {isCustomTimeInvalid && (
                    <p className="text-[11px] font-semibold text-rose-600">
                      Start Time must be earlier than End Time.
                    </p>
                  )}

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px]">
                    <span className="font-semibold text-slate-700">
                      Booked / Active Slots on {modalDate}:{" "}
                    </span>
                    {modalDayBookings.filter((b: any) => b.status === "APPROVED").length === 0 ? (
                      <span className="text-slate-500">None yet â€” pick any start & end time.</span>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {modalDayBookings
                          .filter((b: any) => b.status === "APPROVED")
                          .map((b: any) => {
                            const endObj = new Date(b.endTime);
                            const nextStr = `${String(endObj.getHours()).padStart(2, "0")}:${String(
                              endObj.getMinutes()
                            ).padStart(2, "0")}`;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  const [hh, mm] = nextStr.split(":").map(Number);
                                  setStartTime(nextStr);
                                  setEndTime(
                                    `${String(Math.min(23, hh + 1)).padStart(2, "0")}:${String(
                                      mm
                                    ).padStart(2, "0")}`
                                  );
                                }}
                                className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 hover:border-indigo-400 font-medium"
                                title="Click to set start time right after this booking ends"
                              >
                                {new Date(b.startTime).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}{" "}
                                -{" "}
                                {new Date(b.endTime).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}{" "}
                                <span className="text-indigo-600 font-semibold">
                                  (Free from {nextStr})
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedSlotCheck?.alreadyRequestedByMe && (
                <div className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                  You already have an active request/booking for this time window. Other users can
                  still join the queue for this slot.
                </div>
              )}

              {!selectedSlotCheck?.alreadyRequestedByMe &&
                !selectedSlotCheck?.isApprovedBooked &&
                (selectedSlotCheck?.pendingQueueCount ?? 0) > 0 && (
                  <div className="text-xs font-medium text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-xl p-2.5">
                    This slot is not approved yetâ€”your request will join the queue at position{" "}
                    <strong>#{(selectedSlotCheck?.pendingQueueCount ?? 0) + 1}</strong>.
                  </div>
                )}

              {selectedSlotCheck?.isApprovedBooked && selectedSlotCheck?.conflictBooking && (
                <div className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2">
                  <p>
                    Room {bookingRoom.roomNumber} is already booked from{" "}
                    <strong>
                      {new Date(selectedSlotCheck.conflictBooking.startTime).toLocaleTimeString(
                        [],
                        { hour: "2-digit", minute: "2-digit" }
                      )}
                    </strong>{" "}
                    to{" "}
                    <strong>
                      {new Date(selectedSlotCheck.conflictBooking.endTime).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </strong>
                    . You can only request starting at or after{" "}
                    <strong>{selectedSlotCheck.nextFreeStart}</strong>.
                  </p>
                  {selectedSlotCheck.nextFreeStart && (
                    <button
                      type="button"
                      onClick={() => {
                        const [hh, mm] = selectedSlotCheck.nextFreeStart!.split(":").map(Number);
                        const newEndH = Math.min(23, hh + 1);
                        setStartTime(selectedSlotCheck.nextFreeStart!);
                        setEndTime(
                          `${String(newEndH).padStart(2, "0")}:${String(mm).padStart(2, "0")}`
                        );
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 font-semibold hover:bg-rose-100"
                    >
                      Set Start Time to {selectedSlotCheck.nextFreeStart}
                    </button>
                  )}
                </div>
              )}

              {suggestedRooms.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <p className="font-semibold text-slate-800 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" /> Free alternative rooms:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedRooms.map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => {
                          setBookingRoom(alt);
                          setSuggestedRooms([]);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        Room {alt.roomNumber} ({alt.capacity} seats)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Booking Purpose / Reason *
                </label>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g., CSE-204 Lecture or Lab"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              {currentUserRole === "FACULTY" && (
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isSemesterRecurring}
                      onChange={(e) => setIsSemesterRecurring(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <Repeat className="w-3.5 h-3.5 text-indigo-600" />
                    Full Semester Recurring Class (Requires Admin Approval)
                  </label>

                  {isSemesterRecurring && (
                    <div className="space-y-2.5 pt-1">
                      <div>
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Select Days of Week
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {WEEKDAYS.map((day) => {
                            const active = repeatDaysOfWeek.includes(day.value);
                            return (
                              <button
                                key={day.value}
                                type="button"
                                onClick={() => toggleWeekday(day.value)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                                  active
                                    ? "bg-indigo-600 text-white border-indigo-600"
                                    : "bg-white text-slate-700 border-slate-200"
                                }`}
                              >
                                {day.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {repeatDaysOfWeek.length > 0 && (
                        <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-2.5">
                          <span className="block text-[11px] font-bold text-slate-800">
                            Time Slot Per Selected Day
                          </span>
                          {WEEKDAYS.filter((d) => repeatDaysOfWeek.includes(d.value)).map((day) => {
                            const slot = dayTimeMap[day.value] || {
                              startTime: day.defaultStart,
                              endTime: day.defaultEnd,
                            };
                            return (
                              <div
                                key={day.value}
                                className="grid grid-cols-12 items-center gap-2 text-xs"
                              >
                                <span className="col-span-3 font-bold text-slate-800">{day.label}</span>
                                <input
                                  type="time"
                                  value={slot.startTime}
                                  onChange={(e) => updateDayTime(day.value, "startTime", e.target.value)}
                                  className="col-span-4 px-2 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50"
                                />
                                <input
                                  type="time"
                                  value={slot.endTime}
                                  onChange={(e) => updateDayTime(day.value, "endTime", e.target.value)}
                                  className="col-span-5 px-2 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Duration (Weeks)
                        </label>
                        <select
                          value={repeatWeeks}
                          onChange={(e) => setRepeatWeeks(Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                        >
                          <option value={8}>8 Weeks (2 Months)</option>
                          <option value={12}>12 Weeks (3 Months / Semester)</option>
                          <option value={16}>16 Weeks (Full 4-Month Semester)</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional setup or equipment details..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBookingRoom(null);
                    setSuggestedRooms([]);
                  }}
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    isCustomTimeInvalid ||
                    Boolean(selectedSlotCheck?.isApprovedBooked) ||
                    Boolean(selectedSlotCheck?.alreadyRequestedByMe)
                  }
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting
                    ? "Submitting..."
                    : isSemesterRecurring
                    ? "Send Semester Request to Admin"
                    : currentUserRole === "FACULTY"
                    ? "Auto-Approve Booking"
                    : (selectedSlotCheck?.pendingQueueCount ?? 0) > 0
                    ? "Join Queue"
                    : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

