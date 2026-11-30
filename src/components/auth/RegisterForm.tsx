"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { registerAction } from "@/app/actions/auth.actions";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { PasswordStrengthBar } from "@/components/ui/PasswordStrengthBar";
import { University, User, Mail, Lock, Building2, IdCard, ArrowRight, Eye, EyeOff } from "lucide-react";

export function RegisterForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [logoMissing, setLogoMissing] = useState(false);

  const pwdEval = evaluatePasswordStrength(password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!pwdEval.isStrong) {
      toast.error("Please choose a Strong password (8+ chars, uppercase, lowercase, number, special char).");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setLoading(true);
    const res = await registerAction({
      fullName,
      email,
      password,
      department,
      role: "STUDENT",
      studentId,
    });
    setLoading(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success("Student account created successfully! Please sign in.");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#f6f7fa] text-slate-900 flex flex-col justify-between relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(164,22,26,0.10),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(11,37,69,0.10),transparent_50%)]"
      />
      <div className="h-1.5 w-full bg-[#A4161A] relative z-10" />

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
          <div className="bg-[#0B2545] px-6 py-5 text-white border-b-4 border-[#A4161A]">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-xl bg-white p-1.5 shadow-md ring-1 ring-white/25 flex items-center justify-center shrink-0">
                {!logoMissing ? (
                  <img
                    src="/images/presidency-logo.png"
                    alt="Presidency University"
                    className="w-full h-full object-contain"
                    onError={() => setLogoMissing(true)}
                  />
                ) : (
                  <University className="w-7 h-7 text-[#A4161A]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-200">
                  Sapientia Et Scientia
                </p>
                <h1 className="text-lg font-bold tracking-tight leading-snug text-white truncate">
                  Presidency University
                </h1>
                <p className="text-xs text-slate-300">
                  Student Account Registration
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7">
            <div className="mb-4">
              <h2 className="text-base font-bold text-[#0B2545]">Create Student Account</h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Faculty accounts are provisioned directly by the university administration.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="fullName" className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Arafat Rahman"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="studentId" className="block text-xs font-semibold text-slate-700 mb-1">
                  Student ID
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="studentId"
                    type="text"
                    required
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g. 251045038"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1">
                  University Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@pu.edu.bd"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="department" className="block text-xs font-semibold text-slate-700 mb-1">
                  Department
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="department"
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. CSE, EEE, BBA"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="password"
                    type={showPwd ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8+ chars, A-Z, a-z, 0-9, symbol"
                    className="w-full pl-9 pr-10 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((prev) => !prev)}
                    aria-label={showPwd ? "Hide password" : "Show password"}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <PasswordStrengthBar password={password} />
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="confirmPassword"
                    type={showConfirmPwd ? "text" : "password"}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-9 pr-10 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPwd((prev) => !prev)}
                    aria-label={showConfirmPwd ? "Hide password" : "Show password"}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#A4161A] hover:bg-[#861115] active:bg-[#6E0D10] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-60 mt-2 cursor-pointer"
              >
                {loading ? "Creating account..." : "Register as Student"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-600">
              Already have an account?{" "}
              <Link href="/login" className="text-[#A4161A] font-semibold hover:underline">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-3 px-4 text-center text-[11px] text-slate-400">
        Presidency University &bull; Campus Room Management System
      </footer>
    </div>
  );
}
