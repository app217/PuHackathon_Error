import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminStudentsClient } from "@/components/admin/AdminStudentsClient";

export default async function AdminStudentsPage() {
  await requireRole(["ADMIN", "STAFF"]);

  const users = await prisma.user
    .findMany({
      select: {
        id: true,
        studentId: true,
        fullName: true,
        department: true,
        email: true,
        role: true,
        isBlocked: true,
        blockedReason: true,
        createdAt: true,
        _count: {
          select: { bookings: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    })
    .catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Manage Students & Users</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          View registered students and faculty, and block or unblock accounts
        </p>
      </div>

      <AdminStudentsClient users={users} />
    </div>
  );
}


