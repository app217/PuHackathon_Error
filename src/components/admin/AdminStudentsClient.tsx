"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleUserBlockAction } from "@/app/actions/user.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Ban, CheckCircle2, Search, GraduationCap, Briefcase } from "lucide-react";

export function AdminStudentsClient({ users }: { users: any[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "STUDENT" | "FACULTY">("STUDENT");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "BLOCKED">("ALL");

  const [blockTarget, setBlockTarget] = useState<any | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (statusFilter === "BLOCKED" && !u.isBlocked) return false;
      if (statusFilter === "ACTIVE" && u.isBlocked) return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchesName = String(u.fullName || "").toLowerCase().includes(q);
        const matchesEmail = String(u.email || "").toLowerCase().includes(q);
        const matchesId = String(u.studentId || "").toLowerCase().includes(q);
        const matchesDept = String(u.department || "").toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesId && !matchesDept) return false;
      }

      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  function openBlockModal(user: any) {
    setBlockTarget(user);
    setReason(user.blockedReason || "");
  }

  async function handleConfirmBlock() {
    if (!blockTarget) return;
    setSubmitting(true);
    const res = await toggleUserBlockAction(blockTarget.id, true, reason);
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(` has been blocked.`);
    router.refresh();
    setBlockTarget(null);
    setReason("");
  }

  async function handleUnblock(user: any) {
    setSubmitting(true);
    const res = await toggleUserBlockAction(user.id, false);
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(` has been unblocked.`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, Student ID, email, or department..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
          >
            <option value="STUDENT">Students Only</option>
            <option value="FACULTY">Faculty Only</option>
            <option value="ALL">All Users</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="BLOCKED">Blocked</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3 px-4">User</th>
              <th className="py-3 px-4">ID / Email</th>
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4">Bookings</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                  No users found matching your filters.
                </td>
              </tr>
            ) : (
              filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                      {u.role === "STUDENT" ? (
                        <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <Briefcase className="w-3.5 h-3.5 text-slate-600" />
                      )}
                      <span>{u.fullName}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">{u.role}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono text-slate-800">{u.studentId || "—"}</div>
                    <div className="text-[11px] text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-700">{u.department}</td>
                  <td className="py-3 px-4 font-semibold text-slate-700">
                    {u._count?.bookings ?? 0}
                  </td>
                  <td className="py-3 px-4">
                    {u.isBlocked ? (
                      <div className="space-y-1">
                        <Badge variant="destructive">Blocked</Badge>
                        {u.blockedReason && (
                          <div className="text-[11px] text-rose-600 max-w-[200px] truncate" title={u.blockedReason}>
                            {u.blockedReason}
                          </div>
                        )}
                      </div>
                    ) : (
                      <Badge variant="success">Active</Badge>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {u.role === "ADMIN" ? (
                      <span className="text-[11px] text-slate-400">Protected</span>
                    ) : u.isBlocked ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => handleUnblock(u)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Unblock
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={submitting}
                        onClick={() => openBlockModal(u)}
                      >
                        <Ban className="w-3.5 h-3.5" />
                        Block
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={Boolean(blockTarget)} onOpenChange={(open) => !open && setBlockTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Block {blockTarget?.fullName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-slate-600">
              Blocking this user will prevent them from signing in or using the portal until unblocked.
            </p>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reason (Optional)</label>
              <Textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Repeated no-show or misuse of booked rooms"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlockTarget(null)} disabled={submitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmBlock} disabled={submitting}>
              {submitting ? "Blocking..." : "Confirm Block"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}