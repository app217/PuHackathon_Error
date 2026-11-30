import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminStaffClient } from "@/components/admin/AdminStaffClient";

export default async function AdminStaffPage() {
  await requireRole(["ADMIN"]);

  const staffList = await prisma.user.findMany({
    where: { role: "STAFF" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      fullName: true,
      email: true,
      department: true,
      role: true,
      isBlocked: true,
      createdAt: true,
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Manage Staff (Sub-Admins)</h1>
        <p className="text-xs text-slate-500">
          Only primary Admin can create or manage Staff accounts.
        </p>
      </div>
      <AdminStaffClient staffList={staffList} />
    </div>
  );
}