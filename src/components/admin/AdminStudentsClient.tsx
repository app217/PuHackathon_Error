"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleUserBlockAction, deleteUserByAdminAction } from "@/app/actions/user.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Ban, CheckCircle2, Search, GraduationCap, Briefcase, Trash2 } from "lucide-react";

export function AdminStudentsClient({ users }: { users: any[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "STUDENT" | "FACULTY">("STUDENT");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "BLOCKED">("ALL");

  const [blockTarget, setBlockTarget] = useState<any | null>(null);
  const [reason, setReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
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
        return matchesName || matchesEmail || matchesId || matchesDept;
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

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`${blockTarget.fullName} has been blocked.`);
    router.refresh();
    setBlockTarget(null);
    setReason("");
  }

  async function handleUnblock(user: any) {
    setSubmitting(true);
    const res = await toggleUserBlockAction(user.id, false);
    setSubmitting(false);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`${user.fullName} has been unblocked.`);
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    const res = await deleteUserByAdminAction(deleteTarget.id);
    setSubmitting(false);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`${deleteTarget.fullName} has been removed.`);
    router.refresh();
    setDeleteTarget(null);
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
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
          />
        </div>

        <div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
          >
            <option value="STUDENT">Students Only</option>
            <option value="FACULTY">Faculty Only</option>
            <option value="ALL">All Roles</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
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
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
                <tr key={u.id} className="hover:bg-slate-50/60 transition">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-800 flex items-center gap-2">
                      {u.role === "FACULTY" ? (
                        <Briefcase className="w-3.5 h-3.5 text-[#0B2545]" />
                      ) : (
                        <GraduationCap className="w-3.5 h-3.5 text-[#A4161A]" />
                      )}
                      <span>{u.fullName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono text-[11px] text-slate-700">{u.studentId || "—"}</div>
                    <div className="text-[11px] text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{u.department || "—"}</td>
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
                    ) : (
                      <div className="inline-flex items-center justify-end gap-2">
                        {u.isBlocked ? (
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
                            variant="outline"
                            disabled={submitting}
                            onClick={() => openBlockModal(u)}
                          >
                            <Ban className="w-3.5 h-3.5 text-amber-600" />
                            Block
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={submitting}
                          onClick={() => setDeleteTarget(u)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </Button>
                      </div>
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

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {deleteTarget?.fullName}?</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-xs text-slate-600">
            <p>
              This will permanently delete <span className="font-semibold text-slate-800">{deleteTarget?.email}</span> and remove their account, tokens, notifications, and associated booking records from the database.
            </p>
            <p className="text-rose-600 font-medium">This action cannot be undone.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={submitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={submitting}>
              {submitting ? "Removing..." : "Confirm Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
