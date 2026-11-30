"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import { toast } from "sonner";
import { ShieldCheck, Lock, Mail, ArrowRight, ArrowLeft, Eye, EyeOff } from "lucide-react";

export function AdminLoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [logoMissing, setLogoMissing] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const res = await signIn("credentials", {
      identifier: identifier.trim(),
      password,
      redirect: false,
    });

    if (res?.error) {
      setLoading(false);
      toast.error("Invalid Admin / Staff credentials or account is blocked.");
      return;
    }

    const sessionResp = await fetch("/api/auth/session");
    const sessionData = await sessionResp.json().catch(() => null);
    const role = sessionData?.user?.role;

    setLoading(false);

    if (role !== "ADMIN" && role !== "STAFF") {
      await signOut({ redirect: false });
      toast.error("This portal is strictly for Admin and Staff accounts. Please use standard login.");
      return;
    }

    toast.success(`Welcome to ${role === "ADMIN" ? "Admin" : "Staff"} Portal.`);
    router.push("/admin/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#071930] text-slate-100 flex flex-col justify-between relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(164,22,26,0.24),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(19,49,92,0.45),transparent_55%)]"
      />
      <div className="h-1.5 w-full bg-[#A4161A] relative z-10" />

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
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
                  <ShieldCheck className="w-7 h-7 text-[#A4161A]" />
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
                  Admin &amp; Staff Portal (/admin/login)
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7">
            <div className="mb-5">
              <h2 className="text-base font-bold text-[#0B2545]">
                Administrative Sign In
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Restricted access for authorized administrators &amp; sub-admin staff
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-identifier"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Admin / Staff Email or ID
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="admin-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="admin@pu.edu.bd or ID"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545] transition"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#A4161A] hover:bg-[#861115] active:bg-[#6E0D10] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-60 cursor-pointer"
              >
                {loading ? "Authenticating..." : "Sign In to Admin Portal"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2545] hover:text-[#A4161A] transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Student / Faculty Login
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
