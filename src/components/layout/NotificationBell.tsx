"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/actions/notification.actions";
import { formatDistanceToNow } from "date-fns";

interface NotifItem {
  id: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: Date | string;
}

export function NotificationBell({
  notifications,
  historyHref,
}: {
  notifications: NotifItem[];
  historyHref: string;
}) {
  const [open, setOpen] = useState(false);
  const unreadCount = (notifications ?? []).filter((n) => !n.isRead).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 transition"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <span className="font-semibold text-sm text-slate-900">
                Notifications ({unreadCount} unread)
              </span>
              {unreadCount > 0 && (
                <button
                  onClick={async () => {
                    await markAllNotificationsReadAction();
                  }}
                  className="text-xs text-indigo-600 hover:underline flex items-center gap-1 font-medium"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {notifications.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">No notifications yet.</p>
              ) : (
                notifications.slice(0, 6).map((n) => (
                  <div
                    key={n.id}
                    onClick={async () => {
                      if (!n.isRead) await markNotificationReadAction(n.id);
                      setOpen(false);
                    }}
                    className={`p-3.5 text-left transition hover:bg-slate-50 ${
                      !n.isRead ? "bg-indigo-50/40" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                    {n.link && (
                      <Link
                        href={n.link}
                        className="inline-block mt-1.5 text-[11px] font-medium text-indigo-600 hover:underline"
                      >
                        View details â†’
                      </Link>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="p-2.5 border-t border-slate-100 bg-slate-50 text-center">
              <Link
                href={historyHref}
                onClick={() => setOpen(false)}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                View Full Notification History
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}