"use server";

import { revalidatePath } from "next/cache";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { validateStrongPassword } from "@/lib/password-policy";

export async function createStaffAction(rawInput: {
  fullName: string;
  email: string;
  password: string;
  department: string;
}) {
  try {
    await requireRole(["ADMIN"]);

    const fullName = String(rawInput?.fullName ?? "").trim();
    const email = String(rawInput?.email ?? "").trim().toLowerCase();
    const password = String(rawInput?.password ?? "");
    const department = String(rawInput?.department ?? "").trim();

    if (!fullName || !email || !password || !department) {
      return { error: "Full name, email, department, and password are required." };
    }

    const pwdError = validateStrongPassword(password);
    if (pwdError) {
      return { error: pwdError };
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return { error: "An account with this email already exists." };
    }

    const passwordHash = await argon2.hash(password);

    const staff = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        department,
        role: "STAFF",
        studentId: null,
        isBlocked: false,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        department: true,
        role: true,
        isBlocked: true,
        createdAt: true,
      },
    });

    revalidatePath("/admin/staff");
    return { success: true, staff };
  } catch (err: any) {
    return { error: err?.message || "Failed to create staff account." };
  }
}

export async function toggleStaffStatusAction(staffId: string, isBlocked: boolean) {
  try {
    await requireRole(["ADMIN"]);
    const id = String(staffId || "").trim();
    if (!id) return { error: "Staff ID is required." };

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target || target.role !== "STAFF") {
      return { error: "Staff account not found." };
    }

    await prisma.user.update({
      where: { id },
      data: {
        isBlocked,
        blockedReason: isBlocked ? "Disabled by primary administrator" : null,
      },
    });

    revalidatePath("/admin/staff");
    return { success: true };
  } catch (err: any) {
    return { error: err?.message || "Failed to update staff status." };
  }
}
