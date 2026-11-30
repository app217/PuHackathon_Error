"use client";

import React from "react";
import { evaluatePasswordStrength } from "@/lib/password-policy";

export function PasswordStrengthBar({ password }: { password: string }) {
  if (!password) return null;

  const info = evaluatePasswordStrength(password);

  const barColor =
    info.label === "Strong"
      ? "bg-emerald-600"
      : info.label === "Medium"
      ? "bg-amber-500"
      : "bg-rose-600";

  const textColor =
    info.label === "Strong"
      ? "text-emerald-700"
      : info.label === "Medium"
      ? "text-amber-700"
      : "text-rose-700";

  const widthPercent =
    info.label === "Strong" ? "100%" : info.label === "Medium" ? "66%" : "33%";

  const missing: string[] = [];
  if (!info.hasMinLength) missing.push("8+ chars");
  if (!info.hasUpper) missing.push("Uppercase");
  if (!info.hasLower) missing.push("Lowercase");
  if (!info.hasNumber) missing.push("Number");
  if (!info.hasSpecial) missing.push("Special char");

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-500 font-medium">Password Strength</span>
        <span className={`font-bold ${textColor}`}>{info.label}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
        <div
          className={`h-full transition-all duration-200 ${barColor}`}
          style={{ width: widthPercent }}
        />
      </div>
      {missing.length > 0 ? (
        <p className="text-[10px] text-slate-500">
          Needs: <span className="font-semibold text-slate-700">{missing.join(", ")}</span>
        </p>
      ) : (
        <p className="text-[10px] font-semibold text-emerald-700">
          Meets all strong password requirements
        </p>
      )}
    </div>
  );
}
