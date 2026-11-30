"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createRoomAction, updateRoomAction, deleteRoomAction } from "@/actions/room.actions";
import { Plus, Pencil, Trash2, X, CalendarClock } from "lucide-react";

const FEATURE_OPTIONS = [
  "AC",
  "Non-AC",
  "Projector",
  "Smart Board",
  "Computer Lab",
  "Multimedia System",
  "Laboratory",
  "Whiteboard",
];

const ROOM_CATEGORIES = [
  { value: "CLASSROOM", label: "Classroom" },
  { value: "LAB", label: "Lab" },
  { value: "SEMINAR", label: "Seminar" },
] as const;

const WEEKDAYS = [
  { label: "Sun", value: 0, defaultStart: "15:00", defaultEnd: "17:00" },
  { label: "Mon", value: 1, defaultStart: "10:00", defaultEnd: "11:00" },
  { label: "Tue", value: 2, defaultStart: "09:00", defaultEnd: "10:30" },
  { label: "Wed", value: 3, defaultStart: "09:00", defaultEnd: "10:30" },
  { label: "Thu", value: 4, defaultStart: "11:00", defaultEnd: "12:30" },
  { label: "Fri", value: 5, defaultStart: "09:00", defaultEnd: "10:30" },
  { label: "Sat", value: 6, defaultStart: "09:00", defaultEnd: "10:30" },
];

interface FacultyOption {
  id: string;
  name: string;
  email?: string;
}

export function AdminRoomsClient({
  rooms,
  facultyList = [],
  savedSemesters = ["Fall 2026", "Spring 2027"],
  canManageRooms = true,
}: {
  rooms: any[];
  facultyList?: FacultyOption[];
  savedSemesters?: string[];
  canManageRooms?: boolean;
}) {
  const [semesterOptions, setSemesterOptions] = useState<string[]>(savedSemesters);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<any | null>(null);

  const [roomNumber, setRoomNumber] = useState("");
  const [category, setCategory] = useState<"CLASSROOM" | "LAB" | "SEMINAR">("CLASSROOM");
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("");
  const [capacity, setCapacity] = useState(40);
  const [description, setDescription] = useState("");
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(["AC", "Whiteboard"]);

  // Fixed Recurring Class Slot state with per-weekday time slots
  const [fixedEnabled, setFixedEnabled] = useState(false);
  const [fixedDays, setFixedDays] = useState<number[]>([0, 1]);
  const [dayTimeMap, setDayTimeMap] = useState<Record<number, { startTime: string; endTime: string }>>({
    0: { startTime: "15:00", endTime: "17:00" },
    1: { startTime: "10:00", endTime: "11:00" },
    2: { startTime: "09:00", endTime: "10:30" },
    3: { startTime: "09:00", endTime: "10:30" },
    4: { startTime: "11:00", endTime: "12:30" },
    5: { startTime: "09:00", endTime: "10:30" },
    6: { startTime: "09:00", endTime: "10:30" },
  });

  const [fixedStartDate, setFixedStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  });
  const [fixedWeeks, setFixedWeeks] = useState(12);
  const [fixedLabel, setFixedLabel] = useState("");
  const [semesterName, setSemesterName] = useState(savedSemesters[0] || "Fall 2026");
  const [sectionNo, setSectionNo] = useState("");
  const [selectedFacultyId, setSelectedFacultyId] = useState(facultyList[0]?.id || "");
  const [customFacultyName, setCustomFacultyName] = useState("");

  const [saving, setSaving] = useState(false);

  function openCreate() {
    if (!canManageRooms) return;
    setEditingRoom(null);
    setRoomNumber("");
    setCategory("CLASSROOM");
    setBuilding("");
    setFloor("");
    setCapacity(40);
    setDescription("");
    setSelectedFeatures(["AC", "Whiteboard"]);
    setFixedEnabled(false);
    setFixedDays([0, 1]);
    setFixedWeeks(12);
    setFixedLabel("");
    setSemesterName(semesterOptions[0] || "Fall 2026");
    setSectionNo("");
    setSelectedFacultyId(facultyList[0]?.id || "");
    setCustomFacultyName("");
    setModalOpen(true);
  }

  function openEdit(r: any) {
    if (!canManageRooms) return;
    setEditingRoom(r);
    setRoomNumber(r.roomNumber);
    setCategory((["CLASSROOM", "LAB", "SEMINAR"].includes(r.category) ? r.category : "CLASSROOM") as "CLASSROOM" | "LAB" | "SEMINAR");
    setBuilding(r.building);
    setFloor(r.floor);
    setCapacity(r.capacity);
    setDescription(r.description || "");
    setSelectedFeatures(r.features.map((f: any) => f.name));
    setFixedEnabled(false);
    setModalOpen(true);
  }

  function toggleFeature(feat: string) {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((item) => item !== feat) : [...prev, feat]
    );
  }

  function toggleFixedDay(dayVal: number) {
    setFixedDays((prev) =>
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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!canManageRooms) {
      toast.error("Only Admin can create or update rooms.");
      return;
    }
    setSaving(true);

    const trimmedSemester = semesterName.trim();
    if (trimmedSemester && !semesterOptions.includes(trimmedSemester)) {
      setSemesterOptions((prev) => [trimmedSemester, ...prev]);
    }

    const matchedFaculty = facultyList.find((f) => f.id === selectedFacultyId);
    const finalFacultyName =
      customFacultyName.trim() || matchedFaculty?.name || "";

    const daySchedules = fixedDays.map((d) => ({
      dayOfWeek: d,
      startTime: dayTimeMap[d]?.startTime || "09:00",
      endTime: dayTimeMap[d]?.endTime || "10:30",
    }));

    const firstSlot = daySchedules[0] || { startTime: "09:00", endTime: "10:30" };

    const payload: any = {
      category,
      roomNumber,
      building,
      floor,
      capacity,
      description,
      features: selectedFeatures,
      fixedSchedule: !editingRoom
        ? {
            enabled: fixedEnabled,
            daysOfWeek: fixedDays,
            daySchedules,
            startDate: fixedStartDate,
            startTime: firstSlot.startTime,
            endTime: firstSlot.endTime,
            weeks: fixedWeeks,
            label: fixedLabel,
            semesterName: trimmedSemester,
            sectionNo: sectionNo.trim(),
            facultyId: selectedFacultyId,
            facultyName: finalFacultyName,
          }
        : undefined,
    };

    const res: any = editingRoom
      ? await updateRoomAction(editingRoom.id, payload)
      : await createRoomAction(payload);

    setSaving(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(
        editingRoom
          ? "Room updated."
          : res?.fixedSlotsCreated
          ? `Room created with ${res.fixedSlotsCreated} fixed recurring class slots!`
          : "New room created."
      );
      setModalOpen(false);
    }
  }

  async function handleDelete(room: any) {
    if (!canManageRooms) {
      toast.error("Only Admin can delete rooms.");
      return;
    }
    if (!confirm(`Permanently delete Room ${room.roomNumber}? This will also remove its associated bookings.`)) {
      return;
    }
    const res: any = await deleteRoomAction(room.id);
    if (res?.error) toast.error(res.error);
    else toast.success(`Room ${room.roomNumber} permanently deleted.`);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        {!canManageRooms ? (
          <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
            Staff accounts have view-only access to rooms. Room creation, editing, and deletion are restricted to Admin.
          </p>
        ) : (
          <div />
        )}

        {canManageRooms && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#081b33] text-white text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add New Room
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3.5 px-4">Room</th>
              <th className="py-3.5 px-4">Building &amp; Floor</th>
              <th className="py-3.5 px-4">Seats</th>
              <th className="py-3.5 px-4">Facilities</th>
              <th className="py-3.5 px-4">State</th>
              {canManageRooms && <th className="py-3.5 px-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {rooms.map((r) => (
              <tr key={r.id} className={r.isArchived ? "bg-slate-50/80 opacity-70" : ""}>
                <td className="py-3.5 px-4">
                  <div className="font-bold text-slate-900">Room {r.roomNumber}</div>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                    {r.category || "CLASSROOM"}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-slate-600">
                  {r.building} &bull; {r.floor}
                </td>
                <td className="py-3.5 px-4 font-semibold text-slate-700">{r.capacity}</td>
                <td className="py-3.5 px-4">
                  <div className="flex flex-wrap gap-1">
                    {r.features.map((f: any) => (
                      <span
                        key={f.name}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]"
                      >
                        {f.name}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      r.isArchived ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {r.isArchived ? "Archived" : "Active"}
                  </span>
                </td>
                {canManageRooms && (
                  <td className="py-3.5 px-4 text-right space-x-1.5">
                    <button
                      onClick={() => openEdit(r)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleDelete(r)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canManageRooms && modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingRoom ? `Edit Room ${editingRoom.roomNumber}` : "Add New University Room"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Room Category *</label>
                <div className="grid grid-cols-3 gap-2">
                  {ROOM_CATEGORIES.map((cat) => {
                    const active = category === cat.value;
                    return (
                      <button
                        type="button"
                        key={cat.value}
                        onClick={() => setCategory(cat.value)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Room Name / Number *</label>
                  <input
                    type="text"
                    required
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="e.g., 305 or LAB-2"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Total Seats *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Building Name *</label>
                  <input
                    type="text"
                    required
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    placeholder="Academic Building A"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Floor *</label>
                  <input
                    type="text"
                    required
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    placeholder="3rd Floor"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Room Features &amp; Facilities *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {FEATURE_OPTIONS.map((feat) => {
                    const active = selectedFeatures.includes(feat);
                    return (
                      <button
                        type="button"
                        key={feat}
                        onClick={() => toggleFeature(feat)}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                          active
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        {feat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!editingRoom && (
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fixedEnabled}
                      onChange={(e) => setFixedEnabled(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <CalendarClock className="w-4 h-4 text-indigo-600" />
                    Set Fixed Recurring Class Schedule for This Room
                  </label>

                  {fixedEnabled && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Semester Name (Select saved or type new)
                        </label>
                        <input
                          type="text"
                          list="semester-name-options"
                          value={semesterName}
                          onChange={(e) => setSemesterName(e.target.value)}
                          placeholder="e.g., Fall 2026 or Spring 2027"
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                        />
                        <datalist id="semester-name-options">
                          {semesterOptions.map((sem) => (
                            <option key={sem} value={sem} />
                          ))}
                        </datalist>
                        {semesterOptions.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {semesterOptions.map((sem) => (
                              <button
                                type="button"
                                key={sem}
                                onClick={() => setSemesterName(sem)}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition ${
                                  semesterName === sem
                                    ? "bg-indigo-600 text-white border-indigo-600"
                                    : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                                }`}
                              >
                                {sem}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Section No
                          </label>
                          <input
                            type="text"
                            value={sectionNo}
                            onChange={(e) => setSectionNo(e.target.value)}
                            placeholder="e.g., Section A or 7A"
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Faculty
                          </label>
                          {facultyList.length > 0 ? (
                            <select
                              value={selectedFacultyId}
                              onChange={(e) => setSelectedFacultyId(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                            >
                              <option value="">-- Select Faculty --</option>
                              {facultyList.map((fac) => (
                                <option key={fac.id} value={fac.id}>
                                  {fac.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={customFacultyName}
                              onChange={(e) => setCustomFacultyName(e.target.value)}
                              placeholder="Enter Faculty Name"
                              className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                            />
                          )}
                        </div>
                      </div>

                      {facultyList.length > 0 && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Or Custom Faculty Name (Optional)
                          </label>
                          <input
                            type="text"
                            value={customFacultyName}
                            onChange={(e) => setCustomFacultyName(e.target.value)}
                            placeholder="Leave empty to use selected faculty above"
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                      )}

                      <div>
                        <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Select Class Days
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {WEEKDAYS.map((day) => {
                            const active = fixedDays.includes(day.value);
                            return (
                              <button
                                type="button"
                                key={day.value}
                                onClick={() => toggleFixedDay(day.value)}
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

                      {fixedDays.length > 0 && (
                        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                          <span className="block text-[11px] font-bold text-slate-700">
                            Time Slot Per Selected Day
                          </span>
                          {WEEKDAYS.filter((d) => fixedDays.includes(d.value)).map((day) => {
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

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Start Date
                          </label>
                          <input
                            type="date"
                            value={fixedStartDate}
                            onChange={(e) => setFixedStartDate(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Course / Slot Title
                          </label>
                          <input
                            type="text"
                            value={fixedLabel}
                            onChange={(e) => setFixedLabel(e.target.value)}
                            placeholder="e.g., PHY-107 Routine"
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Duration (Weeks)
                        </label>
                        <select
                          value={fixedWeeks}
                          onChange={(e) => setFixedWeeks(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                        >
                          <option value={8}>8 Weeks (2 Months)</option>
                          <option value={12}>12 Weeks (Semester)</option>
                          <option value={16}>16 Weeks (Full Semester)</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Room Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  {saving ? "Saving..." : "Save Room"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
