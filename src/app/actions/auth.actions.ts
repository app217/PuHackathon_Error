"use server";

import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { signOut } from "@/lib/auth";
import { validateStrongPassword } from "@/lib/password-policy";

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  department: string;
  role?: "STUDENT" | "FACULTY";
  studentId?: string;
}

export async function registerAction(rawInput: RegisterPayload) {
  try {
    const fullName = String(rawInput?.fullName ?? "").trim();
    const email = String(rawInput?.email ?? "").trim().toLowerCase();
    const password = String(rawInput?.password ?? "");
    const department = String(rawInput?.department ?? "").trim();
    const role = "STUDENT" as const;
    const studentId = String(rawInput?.studentId ?? "").trim();

    if (!fullName || !email || !password || !department) {
      return { error: "Full name, university email, department, and password are required." };
    }

    const pwdError = validateStrongPassword(password);
    if (pwdError) {
      return { error: pwdError };
    }

    if (!studentId) {
      return { error: "Student ID is required for student registration." };
    }

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return { error: "An account with this university email already exists." };
    }

    const existingStudent = await prisma.user.findUnique({ where: { studentId } });
    if (existingStudent) {
      return { error: "This Student ID is already registered." };
    }

    const passwordHash = await argon2.hash(password);

    await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        department,
        role,
        studentId,
        isBlocked: false,
      },
    });

    return { success: true };
  } catch (err: any) {
    return { error: err?.message || "Registration failed. Please try again." };
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
