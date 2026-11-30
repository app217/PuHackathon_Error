import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminNotificationsPage() {
  const user = await requireRole(["ADMIN", "STAFF"]);
  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  }).catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Notifications</h2>
        <p className="text-xs text-slate-500 mt-0.5">System alerts and booking updates</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">No notifications yet.</p>
        ) : (
          notifications.map((n: any) => (
            <div key={n.id} className="rounded-lg border border-slate-100 p-3 text-sm">
              <p className="font-medium text-slate-900">{n.title ?? "Notification"}</p>
              <p className="text-slate-600 text-xs mt-0.5">{n.message ?? n.body ?? ""}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}


