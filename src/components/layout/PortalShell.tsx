"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  DoorOpen,
  CalendarCheck,
  Bell,
  UserCircle,
  LogOut,
  Users,
  GraduationCap,
  ClipboardList,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth.actions";
import { NotificationBell } from "./NotificationBell";

interface NavItem {
  label: string;
  href: string;
  iconName: string;
}

const iconMap: Record<string, any> = {
  dashboard: LayoutDashboard,
  rooms: DoorOpen,
  bookings: CalendarCheck,
  adminBookings: ClipboardList,
  notifications: Bell,
  profile: UserCircle,
  students: GraduationCap,
  faculty: Users,
  staff: ShieldCheck,
};

export function PortalShell({
  portalType,
  user,
  notifications,
  children,
}: {
  portalType: "USER" | "ADMIN";
  user: { name: string; email: string; role: string; department: string; studentId?: string | null };
  notifications: any[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoMissing, setLogoMissing] = useState(false);

  const navItems: NavItem[] =
    portalType === "ADMIN"
      ? [
          { label: "Dashboard", href: "/admin/dashboard", iconName: "dashboard" },
          { label: "Manage Rooms", href: "/admin/rooms", iconName: "rooms" },
          { label: "Manage Bookings", href: "/admin/bookings", iconName: "adminBookings" },
          { label: "Students", href: "/admin/students", iconName: "students" },
          { label: "Faculty", href: "/admin/faculty", iconName: "faculty" },
          ...(user.role === "ADMIN"
            ? [{ label: "Staff", href: "/admin/staff", iconName: "staff" }]
            : []),
          { label: "Notifications", href: "/admin/notifications", iconName: "notifications" },
          { label: "Admin Profile", href: "/admin/profile", iconName: "profile" },
        ]
      : [
          { label: "Dashboard", href: "/user/dashboard", iconName: "dashboard" },
          { label: "All Rooms", href: "/user/rooms", iconName: "rooms" },
          { label: "My Bookings", href: "/user/my-bookings", iconName: "bookings" },
          { label: "Notifications", href: "/user/notifications", iconName: "notifications" },
          { label: "My Profile", href: "/user/profile", iconName: "profile" },
        ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="p-4 border-b border-slate-200 bg-[#0B2545] text-white flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
          {!logoMissing ? (
            <img
              src="/images/presidency-logo.png"
              alt="Presidency University"
              className="w-full h-full object-contain"
              onError={() => setLogoMissing(true)}
            />
          ) : (
            <ShieldCheck className="w-5 h-5 text-[#A4161A]" />
          )}
        </div>
        <div className="min-w-0">
          <p className="font-bold text-white tracking-tight text-sm truncate">
            Presidency University
          </p>
          <p className="text-[10px] font-semibold text-amber-200 uppercase tracking-wider">
            {portalType === "ADMIN" ? `${user.role} Portal` : `${user.role} Portal`}
          </p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = iconMap[item.iconName] || LayoutDashboard;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active
                  ? "bg-[#0B2545] text-white shadow-sm border-l-4 border-[#A4161A]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100 bg-slate-50/60">
        <div className="mb-3 px-1">
          <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
          <p className="text-[11px] text-slate-500 truncate">{user.department}</p>
          {user.studentId ? (
            <p className="text-[10px] font-mono text-[#0B2545] mt-0.5">ID: {user.studentId}</p>
          ) : (
            <p className="text-[10px] font-semibold text-[#A4161A] mt-0.5">Role: {user.role}</p>
          )}
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-20">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b-2 border-[#A4161A]/20 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen((m) => !m)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-[#0B2545]">
              Presidency University &bull; Room Booking Management System
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell
              notifications={notifications}
              historyHref={portalType === "ADMIN" ? "/admin/notifications" : "/user/notifications"}
            />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}


