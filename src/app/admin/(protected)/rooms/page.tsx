import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminRoomsClient } from "@/components/admin/AdminRoomsClient";

export const dynamic = "force-dynamic";

export default async function AdminRoomsPage() {
  const user = await requireRole(["ADMIN", "STAFF"]);
  const canManageRooms = user.role === "ADMIN";

  const [rooms, facultyUsers, fixedBookings] = await Promise.all([
    prisma.room
      .findMany({
        include: { features: true },
        orderBy: [{ building: "asc" }, { roomNumber: "asc" }],
      })
      .catch(() => []),
    prisma.user
      .findMany({
        where: { role: "FACULTY" },
        select: { id: true, fullName: true, email: true, department: true },
        orderBy: { fullName: "asc" },
      })
      .catch(() => []),
    prisma.booking
      .findMany({
        where: { purpose: { startsWith: "[Fixed Class]" } },
        select: { purpose: true, description: true },
        take: 100,
      })
      .catch(() => []),
  ]);

  const semesterSet = new Set<string>(["Fall 2026", "Spring 2027"]);
  for (const b of fixedBookings) {
    const semMatch = String(b.purpose || "").match(/\[Semester:\s*([^\]]+)\]/i);
    if (semMatch?.[1]?.trim()) {
      semesterSet.add(semMatch[1].trim());
    }
    const descMatch = String(b.description || "").match(/Semester:\s*([^|]+)/i);
    if (descMatch?.[1]?.trim()) {
      semesterSet.add(descMatch[1].trim());
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Manage Rooms</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {canManageRooms
            ? "Add new rooms, update room capacities and amenities, or configure fixed semester class routines"
            : "View rooms, seating capacity, and assigned facilities (Read-only for Staff)"}
        </p>
      </div>

      <AdminRoomsClient
        rooms={rooms}
        facultyList={(facultyUsers || []).map((u: any) => ({ ...u, name: u.name || u.fullName || u.email || "Faculty" }))}
        savedSemesters={Array.from(semesterSet)}
        canManageRooms={canManageRooms}
      />
    </div>
  );
}
