"use client";

import React from "react";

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
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-slate-900">Account Information</h3>
        <p className="text-xs text-slate-500">Your registered university profile details</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 text-sm">
        <div>
          <span className="text-slate-500">Full Name: </span>
          <span className="font-medium text-slate-900">{user.fullName || user.name || "N/A"}</span>
        </div>
        <div>
          <span className="text-slate-500">Email: </span>
          <span className="font-medium text-slate-900">{user.email || "N/A"}</span>
        </div>
        <div>
          <span className="text-slate-500">Role: </span>
          <span className="font-medium text-slate-900">{user.role || "N/A"}</span>
        </div>
        <div>
          <span className="text-slate-500">Department: </span>
          <span className="font-medium text-slate-900">{user.department || "N/A"}</span>
        </div>
        {user.studentId && (
          <div>
            <span className="text-slate-500">Student ID: </span>
            <span className="font-medium text-slate-900">{user.studentId}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default ProfileFormClient;
