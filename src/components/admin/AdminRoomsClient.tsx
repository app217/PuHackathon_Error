"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createRoomAction, updateRoomAction, deleteRoomAction } from "@/actions/room.actions";
import { Plus, Pencil, Trash2, X } from "lucide-react";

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

export function AdminRoomsClient({ rooms }: { rooms: any[] }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<any | null>(null);

  const [roomNumber, setRoomNumber] = useState("");
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("");
  const [capacity, setCapacity] = useState(40);
  const [description, setDescription] = useState("");
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(["AC", "Whiteboard"]);
  const [saving, setSaving] = useState(false);

  function openCreate() {
    setEditingRoom(null);
    setRoomNumber("");
    setBuilding("");
    setFloor("");
    setCapacity(40);
    setDescription("");
    setSelectedFeatures(["AC", "Whiteboard"]);
    setModalOpen(true);
  }

  function openEdit(r: any) {
    setEditingRoom(r);
    setRoomNumber(r.roomNumber);
    setBuilding(r.building);
    setFloor(r.floor);
    setCapacity(r.capacity);
    setDescription(r.description || "");
    setSelectedFeatures(r.features.map((f: any) => f.name));
    setModalOpen(true);
  }

  function toggleFeature(feat: string) {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((item) => item !== feat) : [...prev, feat]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      roomNumber,
      building,
      floor,
      capacity,
      description,
      features: selectedFeatures,
    };

    const res = editingRoom
      ? await updateRoomAction(editingRoom.id, payload)
      : await createRoomAction(payload);

    setSaving(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(editingRoom ? "Room updated." : "New room created.");
      setModalOpen(false);
    }
  }

  async function handleDelete(room: any) {
    if (!confirm(`Delete or archive Room ${room.roomNumber}? Rooms with booking history will be archived.`)) {
      return;
    }
    const res = await deleteRoomAction(room.id);
    if (res.error) toast.error(res.error);
    else toast.success(res.archived ? "Room archived (has booking history)." : "Room deleted.");
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Add New Room
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3.5 px-4">Room</th>
              <th className="py-3.5 px-4">Building & Floor</th>
              <th className="py-3.5 px-4">Seats</th>
              <th className="py-3.5 px-4">Facilities</th>
              <th className="py-3.5 px-4">State</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {rooms.map((r) => (
              <tr key={r.id} className={r.isArchived ? "bg-slate-50/80 opacity-70" : ""}>
                <td className="py-3.5 px-4 font-bold text-slate-900">Room {r.roomNumber}</td>
                <td className="py-3.5 px-4 text-slate-600">
                  {r.building} • {r.floor}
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
                <td className="py-3.5 px-4 text-right space-x-1.5">
                  <button
                    onClick={() => openEdit(r)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(r)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingRoom ? `Edit Room ${editingRoom.roomNumber}` : "Add New University Room"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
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
                  Room Features & Facilities *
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