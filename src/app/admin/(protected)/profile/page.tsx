import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProfileFormClient } from "@/components/profile/ProfileFormClient";

export default async function AdminProfilePage() {
  const sessionUser = await requireRole(["ADMIN", "STAFF"]);
  const dbUser = await prisma.user.findUnique({ where: { id: sessionUser.id } });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">My Profile</h2>
        <p className="text-xs text-slate-500 mt-0.5">Manage your administrator account details</p>
      </div>
      {dbUser && <ProfileFormClient user={dbUser} />}
    </div>
  );
}


