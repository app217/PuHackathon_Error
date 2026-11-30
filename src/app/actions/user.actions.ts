"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function toggleUserBlockAction(
  userId: string,
  blocked: boolean,
  reason?: string
) {
  const admin = await requireRole(["ADMIN"]);
  const targetId = String(userId || "").trim();
  const cleanReason = String(reason || "").trim();

  if (!targetId) {
    return { error: "User ID is required." };
  }

  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) {
    return { error: "User not found." };
  }
  if (target.id === admin.id || target.role === "ADMIN") {
    return { error: "Admin accounts cannot be blocked." };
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
  const admin = await requireRole(["ADMIN"]);
  const userId = String(rawInput?.userId || "").trim();
  const reason = String(rawInput?.reason || "").trim();
  const banType = rawInput?.banType === "PERMANENT" ? "PERMANENT" : "TEMPORARY";
  const hours = Math.max(1, Math.min(24 * 365, Number(rawInput?.durationHours || 72) || 72));

  if (!userId) return { error: "User is required." };
  if (reason.length < 3) return { error: "Please provide a ban reason." };

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { error: "User not found." };
  if (target.id === admin.id || target.role === "ADMIN") {
    return { error: "Admin accounts cannot be banned." };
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
  await requireRole(["ADMIN"]);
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