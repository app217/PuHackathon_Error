import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { markAllNotificationsReadAction } from "@/actions/notification.actions";

export default async function UserNotificationsPage() {
  const user = await requireRole(["STUDENT", "FACULTY"]);

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Notifications History</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Booking approvals, rejections, cancellations, and queue updates
          </p>
        </div>
        <form action={async () => { "use server"; await markAllNotificationsReadAction(); }}>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            Mark All Read
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 shadow-sm">
        {notifications.length === 0 ? (
          <p className="p-10 text-center text-xs text-slate-500">No notifications recorded.</p>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className={`p-4 ${!n.isRead ? "bg-indigo-50/40" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}