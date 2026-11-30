"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { completeAccountSetupAction } from "@/actions/user.actions";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { PasswordStrengthBar } from "@/components/ui/PasswordStrengthBar";
import { University, Lock, Eye, EyeOff, CheckCircle2 } from "lucide-react";

function SetupAccountForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const pwdEval = evaluatePasswordStrength(password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      toast.error("Invalid activation link. Missing token.");
      return;
    }
    if (!pwdEval.isStrong) {
      toast.error("Please choose a Strong password (8+ chars, uppercase, lowercase, number, special char).");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setLoading(true);
    const res = await completeAccountSetupAction({ token, password });
    setLoading(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success("Password saved! You can now sign in with your email.");
    router.push(res.role === "STAFF" ? "/admin/login" : "/login");
  }

  return (
    <div className="min-h-screen bg-[#f6f7fa] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-[#0B2545] px-6 py-5 text-white border-b-4 border-[#A4161A] flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white text-[#A4161A] flex items-center justify-center shrink-0">
            <University className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-base font-bold">Presidency University</h1>
            <p className="text-xs text-slate-300">Account Activation &amp; Password Setup</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600">
            Set a strong password below to activate your university room booking account.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showPwd ? "text" : "password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8+ chars, A-Z, a-z, 0-9, symbol"
                className="w-full pl-9 pr-10 py-2 text-sm rounded-xl border border-slate-200"
              />
              <button
                type="button"
                onClick={() => setShowPwd((p) => !p)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthBar password={password} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm Password *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showConfirmPwd ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full pl-9 pr-10 py-2 text-sm rounded-xl border border-slate-200"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPwd((p) => !p)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-[#A4161A] hover:bg-[#861115] text-white text-sm font-semibold flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {loading ? "Saving Password..." : "Save Password & Activate"}
          </button>

          <div className="text-center pt-2">
            <Link href="/login" className="text-xs text-[#0B2545] hover:underline font-semibold">
              Back to Sign In
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SetupAccountPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <SetupAccountForm />
    </Suspense>
  );
}
