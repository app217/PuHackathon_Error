"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  updateOwnProfileAction,
  changeOwnPasswordAction,
  requestAdminEmailChangeOtpAction,
  verifyAdminEmailChangeOtpAction,
} from "@/actions/user.actions";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { PasswordStrengthBar } from "@/components/ui/PasswordStrengthBar";
import { UserCheck, KeyRound, Save, Eye, EyeOff, Mail } from "lucide-react";

export interface ProfileFormClientProps {
  user: {
    id: string;
    fullName?: string | null;
    name?: string | null;
    email?: string | null;
    role?: string | null;
    department?: string | null;
    studentId?: string | null;
    [key: string]: unknown;
  };
}

export function ProfileFormClient({ user }: ProfileFormClientProps) {
  const router = useRouter();
  const isPrimaryAdmin = user.role === "ADMIN";

  const [fullName, setFullName] = useState(String(user.fullName || user.name || ""));
  const [department, setDepartment] = useState(String(user.department || ""));
  const [savingProfile, setSavingProfile] = useState(false);

  // Direct password change (no email needed)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Admin Email (ID) change ONLY (with Email OTP)
  const [adminNewEmail, setAdminNewEmail] = useState(String(user.email || ""));
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const newPwdEval = evaluatePasswordStrength(newPassword);

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res: any = await updateOwnProfileAction({
        fullName,
        department,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Profile details updated successfully.");
        router.refresh();
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newPwdEval.isStrong) {
      toast.error("Please choose a Strong new password (8+ chars, uppercase, lowercase, number, special char).");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res: any = await changeOwnPasswordAction({
        currentPassword,
        newPassword,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Password changed successfully.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        router.refresh();
      }
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleRequestAdminEmailOtp(e: React.FormEvent) {
    e.preventDefault();
    setSendingOtp(true);
    const res = await requestAdminEmailChangeOtpAction(adminNewEmail);
    setSendingOtp(false);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    setOtpSent(true);
    toast.success(`OTP sent to ${res.sentTo} to confirm email change.`);
  }

  async function handleVerifyAdminEmailOtp(e: React.FormEvent) {
    e.preventDefault();
    setVerifyingOtp(true);
    const res = await verifyAdminEmailChangeOtpAction(otpCode);
    setVerifyingOtp(false);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`Admin Email (ID) updated to ${res.newEmail}!`);
    setOtpSent(false);
    setOtpCode("");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Update Profile Details */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0B2545]/10 text-[#0B2545] flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0B2545]">Account Information</h3>
                <p className="text-xs text-slate-500">Update your display name and department</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
              {user.role || "USER"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/70">
            <div>
              <span className="text-slate-500 block">Current Login Email</span>
              <span className="font-semibold text-slate-900">{user.email || "N/A"}</span>
            </div>
            {user.studentId && (
              <div>
                <span className="text-slate-500 block">Student ID</span>
                <span className="font-semibold text-slate-900">{user.studentId}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="profile-fullname" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                id="profile-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
              />
            </div>

            <div>
              <label htmlFor="profile-department" className="block text-xs font-semibold text-slate-700 mb-1">
                Department
              </label>
              <input
                id="profile-department"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. CSE, EEE, BBA"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
              />
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0B2545] hover:bg-[#133863] text-white transition disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingProfile ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>

        {/* Direct Change Password (No Email Verification Needed) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#A4161A]/10 text-[#A4161A] flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0B2545]">Change Password</h3>
              <p className="text-xs text-slate-500">Verify your current password to set a new strong password</p>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="current-password" className="block text-xs font-semibold text-slate-700 mb-1">
                Current Password *
              </label>
              <div className="relative">
                <input
                  id="current-password"
                  type={showCurrentPwd ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full pl-3 pr-10 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd((prev) => !prev)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="new-password" className="block text-xs font-semibold text-slate-700 mb-1">
                New Password *
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNewPwd ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8+ chars, A-Z, a-z, 0-9, symbol"
                  className="w-full pl-3 pr-10 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((prev) => !prev)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <PasswordStrengthBar password={newPassword} />
            </div>

            <div>
              <label htmlFor="confirm-new-password" className="block text-xs font-semibold text-slate-700 mb-1">
                Confirm New Password *
              </label>
              <div className="relative">
                <input
                  id="confirm-new-password"
                  type={showConfirmPwd ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full pl-3 pr-10 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPwd((prev) => !prev)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#A4161A] hover:bg-[#861115] text-white transition disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ONLY for Primary Admin: Change Login Email (ID) with Email OTP */}
      {isPrimaryAdmin && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="w-9 h-9 rounded-xl bg-[#0B2545]/10 text-[#0B2545] flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0B2545]">Change Admin Login Email (ID)</h3>
              <p className="text-xs text-slate-500">
                Email OTP verification is used only when changing your Admin login email
              </p>
            </div>
          </div>

          <form onSubmit={handleRequestAdminEmailOtp} className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Admin Email (ID)
              </label>
              <input
                type="email"
                required
                value={adminNewEmail}
                onChange={(e) => setAdminNewEmail(e.target.value)}
                placeholder="new-admin@pu.edu.bd"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
              />
            </div>

            <button
              type="submit"
              disabled={sendingOtp}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0B2545] hover:bg-[#133863] text-white transition disabled:opacity-60 cursor-pointer shrink-0"
            >
              {sendingOtp ? "Sending OTP..." : "Send Email OTP"}
            </button>
          </form>

          {otpSent && (
            <form
              onSubmit={handleVerifyAdminEmailOtp}
              className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-3 items-end bg-amber-50/60 p-4 rounded-xl"
            >
              <div className="flex-1 w-full">
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Enter 6-digit OTP sent to {user.email}
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2 text-sm font-mono tracking-widest rounded-xl border border-slate-300 bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={verifyingOtp}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#A4161A] hover:bg-[#861115] text-white cursor-pointer shrink-0"
              >
                {verifyingOtp ? "Verifying..." : "Confirm Email Change"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export default ProfileFormClient;
