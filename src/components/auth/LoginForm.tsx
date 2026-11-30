"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import { toast } from "sonner";
import { University, Lock, IdCard, ArrowRight, ShieldAlert, Eye, EyeOff } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isBlockedParam = searchParams.get("blocked") === "1";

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
      toast.error("Invalid Student ID / University Email, wrong password, or account is blocked.");
      return;
    }

    const sessionResp = await fetch("/api/auth/session");
    const sessionData = await sessionResp.json().catch(() => null);
    const role = sessionData?.user?.role;

    if (role === "ADMIN" || role === "STAFF") {
      await signOut({ redirect: false });
      setLoading(false);
      toast.info("Please use the dedicated Admin & Staff login page (/admin/login).");
      router.push("/admin/login");
      return;
    }

    setLoading(false);
    toast.success("Logged in successfully.");
    router.push("/");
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
                  Room Booking Management System
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7">
            <div className="mb-5">
              <h2 className="text-base font-bold text-[#0B2545]">
                Student &amp; Faculty Sign In
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sign in with your university ID or institutional email
              </p>
            </div>

            {isBlockedParam && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Your account has been blocked by an administrator. Please contact administration.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="identifier" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Student ID or University Email
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 251045038 or you@pu.edu.bd"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A] transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A4161A]/20 focus:border-[#A4161A] transition"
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
                {loading ? "Signing in..." : "Sign In"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-600">
              New Student?{" "}
              <Link href="/register" className="text-[#A4161A] font-semibold hover:underline">
                Create an Account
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
