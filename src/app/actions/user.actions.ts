"use server";

import { revalidatePath } from "next/cache";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function toggleUserBlockAction(
  userId: string,
  blocked: boolean,
  reason?: string
) {
  const actor = await requireRole(["ADMIN", "STAFF"]);
  const targetId = String(userId || "").trim();
  const cleanReason = String(reason || "").trim();

  if (!targetId) {
    return { error: "User ID is required." };
  }

  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) {
    return { error: "User not found." };
  }
  if (target.id === actor.id || target.role === "ADMIN" || target.role === "STAFF") {
    return { error: "Admin and Staff accounts cannot be blocked here." };
  }

  await prisma.user.update({
    where: { id: targetId },
    data: blocked
      ? {
          isBlocked: true,
          blockedUntil: null,
          blockedReason: cleanReason || "Blocked by administrator",
        }
      : {
          isBlocked: false,
          blockedUntil: null,
          blockedReason: null,
        },
  });

  await prisma.notification.create({
    data: {
      userId: targetId,
      title: blocked ? "Account Access Restricted" : "Account Access Restored",
      message: blocked
        ? `Your account has been blocked by an administrator.${cleanReason ? ` Reason: ${cleanReason}` : ""}`
        : "Your account access has been restored by an administrator.",
      link: "/user/bookings",
    },
  });

  revalidatePath("/admin/students");
  revalidatePath("/admin/faculty");
  revalidatePath("/admin/bookings");
  revalidatePath("/user/rooms");
  return { success: true };
}

export async function banUserAction(rawInput: {
  userId: string;
  banType: "TEMPORARY" | "PERMANENT";
  durationHours?: number;
  reason: string;
}) {
  const actor = await requireRole(["ADMIN", "STAFF"]);
  const userId = String(rawInput?.userId || "").trim();
  const reason = String(rawInput?.reason || "").trim();
  const banType = rawInput?.banType === "PERMANENT" ? "PERMANENT" : "TEMPORARY";
  const hours = Math.max(1, Math.min(24 * 365, Number(rawInput?.durationHours || 72) || 72));

  if (!userId) return { error: "User is required." };
  if (reason.length < 3) return { error: "Please provide a ban reason." };

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { error: "User not found." };
  if (target.id === actor.id || target.role === "ADMIN" || target.role === "STAFF") {
    return { error: "Admin and Staff accounts cannot be banned here." };
  }

  const blockedUntil =
    banType === "TEMPORARY" ? new Date(Date.now() + hours * 60 * 60 * 1000) : null;

  await prisma.user.update({
    where: { id: userId },
    data: {
      isBlocked: true,
      blockedUntil,
      blockedReason:
        banType === "PERMANENT"
          ? `[PERMANENT BAN] ${reason}`
          : `[TEMP BAN - ${hours}h] ${reason}`,
    },
  });

  await prisma.notification.create({
    data: {
      userId,
      title: banType === "PERMANENT" ? "Account Permanently Banned" : "Account Temporarily Banned",
      message:
        banType === "PERMANENT"
          ? `Your room booking access has been permanently banned. Reason: ${reason}`
          : `Your room booking access is suspended for ${hours} hour(s). Reason: ${reason}`,
      link: "/user/bookings",
    },
  });

  revalidatePath("/admin/bookings");
  revalidatePath("/admin/students");
  revalidatePath("/admin/faculty");
  revalidatePath("/user/rooms");
  return { success: true };
}

export async function unbanUserAction(userId: string) {
  await requireRole(["ADMIN", "STAFF"]);
  if (!userId) return { error: "User is required." };

  await prisma.user.update({
    where: { id: userId },
    data: {
      isBlocked: false,
      blockedUntil: null,
      blockedReason: null,
    },
  });

  await prisma.notification.create({
    data: {
      userId,
      title: "Booking Ban Lifted",
      message: "Your room booking access has been restored by an administrator.",
      link: "/user/rooms",
    },
  });

  revalidatePath("/admin/bookings");
  revalidatePath("/admin/students");
  revalidatePath("/admin/faculty");
  revalidatePath("/user/rooms");
  return { success: true };
}

export async function createStaffAction(rawInput: {
  fullName: string;
  email: string;
  department: string;
  password: string;
}) {
  await requireRole(["ADMIN"]);

  const fullName = String(rawInput?.fullName || "").trim();
  const email = String(rawInput?.email || "").trim().toLowerCase();
  const department = String(rawInput?.department || "").trim();
  const password = String(rawInput?.password || "");

  if (fullName.length < 2) {
    return { error: "Full name must be at least 2 characters." };
  }
  if (!email || !email.includes("@")) {
    return { error: "Valid university email is required." };
  }
  if (!department) {
    return { error: "Department / Office is required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await argon2.hash(password);

  await prisma.user.create({
    data: {
      fullName,
      email,
      department,
      passwordHash,
      role: "STAFF",
      isBlocked: false,
    },
  });

  revalidatePath("/admin/staff");
  return { success: true };
}

export async function toggleStaffStatusAction(staffId: string, blocked: boolean) {
  const admin = await requireRole(["ADMIN"]);
  const id = String(staffId || "").trim();
  if (!id) return { error: "Staff ID is required." };
  if (id === admin.id) return { error: "Cannot change your own status." };

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.role !== "STAFF") {
    return { error: "Staff account not found." };
  }

  await prisma.user.update({
    where: { id },
    data: {
      isBlocked: blocked,
      blockedUntil: null,
      blockedReason: blocked ? "Suspended by primary administrator" : null,
    },
  });

  revalidatePath("/admin/staff");
  return { success: true };
}

export async function createFacultyAction(rawInput: {
  fullName: string;
  email: string;
  department: string;
  password: string;
}) {
  await requireRole(["ADMIN"]);

  const fullName = String(rawInput?.fullName || "").trim();
  const email = String(rawInput?.email || "").trim().toLowerCase();
  const department = String(rawInput?.department || "").trim();
  const password = String(rawInput?.password || "");

  if (fullName.length < 2) {
    return { error: "Full name must be at least 2 characters." };
  }
  if (!email || !email.includes("@")) {
    return { error: "Valid university email is required." };
  }
  if (!department) {
    return { error: "Department is required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await argon2.hash(password);

  await prisma.user.create({
    data: {
      fullName,
      email,
      department,
      passwordHash,
      role: "FACULTY",
      isBlocked: false,
    },
  });

  revalidatePath("/admin/faculty");
  revalidatePath("/admin/dashboard");
  return { success: true };
}
