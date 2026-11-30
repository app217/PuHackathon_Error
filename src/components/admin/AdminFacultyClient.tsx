"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createFacultyAction, updateUserByAdminAction } from "@/actions/user.actions";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { PasswordStrengthBar } from "@/components/ui/PasswordStrengthBar";
import { UserPlus, X, Eye, EyeOff, Pencil } from "lucide-react";

export function AdminFacultyClient({
  faculty,
  canAddFaculty,
}: {
  faculty: any[];
  canAddFaculty: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Edit Faculty state
  const [editingFaculty, setEditingFaculty] = useState<any | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editDepartment, setEditDepartment] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const pwdEval = evaluatePasswordStrength(password);

  function openEditModal(member: any) {
    setEditingFaculty(member);
    setEditFullName(member.fullName ?? member.name ?? "");
    setEditEmail(member.email ?? "");
    setEditDepartment(member.department ?? "");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingFaculty) return;
    setSavingEdit(true);
    try {
      const res: any = await updateUserByAdminAction({
        userId: editingFaculty.id,
        fullName: editFullName,
        email: editEmail,
        department: editDepartment,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Faculty info updated successfully.");
        setEditingFaculty(null);
        router.refresh();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleAddFaculty(e: React.FormEvent) {
    e.preventDefault();
    if (!canAddFaculty) return;
    if (!pwdEval.isStrong) {
      toast.error("Please enter a Strong password (8+ chars, uppercase, lowercase, number, special char).");
      return;
    }
    setSubmitting(true);
    try {
      const res: any = await createFacultyAction({
        fullName,
        email,
        department,
        password,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Faculty account created successfully.");
        setFullName("");
        setEmail("");
        setDepartment("");
        setPassword("");
        setShowPassword(false);
        setOpen(false);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Faculty</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {canAddFaculty
              ? "Registered faculty members and admin faculty provisioning"
              : "Registered faculty members"}
          </p>
        </div>

        {canAddFaculty && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#A4161A] hover:bg-[#861115] text-white shadow-sm transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> Add Faculty
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Status</th>
                {canAddFaculty && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {faculty.length === 0 ? (
                <tr>
                  <td colSpan={canAddFaculty ? 5 : 4} className="px-4 py-6 text-center text-slate-500">
                    No faculty accounts found.
                  </td>
                </tr>
              ) : (
                faculty.map((f: any) => (
                  <tr key={f.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {f.fullName ?? f.name ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{f.email}</td>
                    <td className="px-4 py-3 text-slate-600">{f.department ?? "-"}</td>
                    <td className="px-4 py-3 text-xs">
                      {f.isBlocked ? (
                        <span className="px-2 py-0.5 rounded-full font-semibold bg-rose-100 text-rose-700">
                          Blocked
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full font-semibold bg-emerald-100 text-emerald-700">
                          Active
                        </span>
                      )}
                    </td>
                    {canAddFaculty && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(f)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Faculty Modal */}
      {canAddFaculty && editingFaculty && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">Edit Faculty Info</h3>
              <button
                type="button"
                onClick={() => setEditingFaculty(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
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
                  Department *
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
                  onClick={() => setEditingFaculty(null)}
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

      {/* Add Faculty Modal */}
      {canAddFaculty && open && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">Add New Faculty Account</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddFaculty} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Dr. Tanvir Ahmed"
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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="faculty@pu.edu.bd"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department *
                </label>
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. CSE, EEE, BBA"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Password *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8+ chars, A-Z, a-z, 0-9, symbol"
                    className="w-full pl-3 pr-9 py-2 text-xs rounded-xl border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <PasswordStrengthBar password={password} />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#A4161A] hover:bg-[#861115] text-white cursor-pointer"
                >
                  {submitting ? "Creating..." : "Create Faculty"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
