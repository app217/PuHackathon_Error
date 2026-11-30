"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function toggleUserBlockAction(
  userId: string,
  shouldBlock: boolean,
  reason?: string
) {
  try {
    await requireRole(["ADMIN"]);

    const targetId = String(userId ?? "").trim();
    if (!targetId) {
      return { error: "User ID is required." };
    }

    const targetUser = await prisma.user.findUnique({ where: { id: targetId } });
    if (!targetUser) {
      return { error: "User not found." };
    }

    if (targetUser.role === "ADMIN") {
      return { error: "Admin accounts cannot be blocked." };
    }

    const cleanReason = shouldBlock
      ? String(reason ?? "").trim() || "Blocked by administrator"
      : null;

    await prisma.user.update({
      where: { id: targetId },
      data: {
        isBlocked: Boolean(shouldBlock),
        blockedReason: cleanReason,
      },
    });

    revalidatePath("/admin/students");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin/dashboard");

    return { success: true };
  } catch (err: any) {
    return { error: err?.message || "Failed to update user block status." };
  }
}