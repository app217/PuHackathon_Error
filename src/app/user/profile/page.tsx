import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProfileFormClient } from "@/components/profile/ProfileFormClient";

export default async function UserProfilePage() {
  const sessionUser = await requireRole(["STUDENT", "FACULTY"]);
  const dbUser = await prisma.user.findUnique({ where: { id: sessionUser.id } });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">My Profile</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage your university account details and password
        </p>
      </div>
      {dbUser && <ProfileFormClient user={dbUser} />}
    </div>
  );
}