"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UserPlus, Shield, Ban, CheckCircle2, Eye, EyeOff, Pencil, X } from "lucide-react";
import {
  createStaffAction,
  toggleStaffStatusAction,
  updateUserByAdminAction,
} from "@/app/actions/user.actions";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { PasswordStrengthBar } from "@/components/ui/PasswordStrengthBar";

interface StaffMember {
  id: string;
  fullName: string;
  email: string;
  department: string;
  role: string;
  isBlocked: boolean;
  createdAt: Date | string;
}

export function AdminStaffClient({ staffList }: { staffList: StaffMember[] }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Edit Staff state
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editDepartment, setEditDepartment] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const pwdEval = evaluatePasswordStrength(password);

  function openEditModal(member: StaffMember) {
    setEditingStaff(member);
    setEditFullName(member.fullName ?? "");
    setEditEmail(member.email ?? "");
    setEditDepartment(member.department ?? "");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStaff) return;
    setSavingEdit(true);
    const res: any = await updateUserByAdminAction({
      userId: editingStaff.id,
      fullName: editFullName,
      email: editEmail,
      department: editDepartment,
    });
    setSavingEdit(false);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    toast.success("Staff info updated successfully.");
    setEditingStaff(null);
    router.refresh();
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();

    if (!pwdEval.isStrong) {
      toast.error("Please enter a Strong password (8+ chars, uppercase, lowercase, number, special char).");
      return;
    }

    setSubmitting(true);

    const res = await createStaffAction({
      fullName,
      email,
      department,
      password,
    });

    setSubmitting(false);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    toast.success("New Staff (Sub-Admin) account created successfully.");
    setFullName("");
    setEmail("");
    setDepartment("");
    setPassword("");
    setShowPassword(false);
    router.refresh();
  }

  async function handleToggleBlock(member: StaffMember) {
    setBusyId(member.id);
    const res = await toggleStaffStatusAction(member.id, !member.isBlocked);
    setBusyId(null);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      !member.isBlocked ? `${member.fullName} suspended.` : `${member.fullName} reactivated.`
    );
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm h-fit">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-[#0B2545] text-white flex items-center justify-center">
            <UserPlus className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Add New Staff</h2>
            <p className="text-[11px] text-slate-500">Sub-admin for bookings &amp; user moderation</p>
          </div>
        </div>

        <form onSubmit={handleCreateStaff} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Md. Rafiqul Islam"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">University Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff.name@pu.edu.bd"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department / Office</label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Registrar / Room Operations"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8+ chars, A-Z, a-z, 0-9, symbol"
                className="w-full pl-3 pr-10 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthBar password={password} />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-[#A4161A] hover:bg-[#861115] text-white text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Creating Staff..." : "Create Staff Account"}
          </button>
        </form>
      </div>

      <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#0B2545]" />
            <h2 className="text-sm font-bold text-slate-900">
              Active &amp; Registered Staff ({staffList.length})
            </h2>
          </div>
        </div>

        {staffList.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">
            No staff accounts created yet. Use the form on the left to add a sub-admin.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {staffList.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{member.fullName}</p>
                      <p className="text-[11px] text-slate-500">{member.email}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{member.department}</td>
                    <td className="py-3 px-4">
                      {member.isBlocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700">
                          Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === member.id}
                          onClick={() => handleToggleBlock(member)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition disabled:opacity-50 cursor-pointer ${
                            member.isBlocked
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                          }`}
                        >
                          {member.isBlocked ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Activate
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5" /> Suspend
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Staff Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">Edit Staff Info</h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  University Email *
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department / Office *
                </label>
                <input
                  type="text"
                  required
                  value={editDepartment}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0B2545] hover:bg-[#163a6b] text-white cursor-pointer"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
