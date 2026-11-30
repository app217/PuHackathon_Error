"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { auth, requireRole } from "@/lib/auth";
import { validateStrongPassword } from "@/lib/password-policy";
import { sendSystemEmail } from "@/lib/mailer";

export async function toggleUserBlockAction(
  userId: string,
  blocked: boolean,
  reason?: string
) {
  const actor = await requireRole(["ADMIN", "STAFF"]);
  const targetId = String(userId || "").trim();
  const cleanReason = String(reason || "").trim();

  if (!targetId) return { error: "User ID is required." };

  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) return { error: "User not found." };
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
    banType === "PERMANENT" ? new Date(Date.now() + hours * 60 * 60 * 1000) : null;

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

  if (fullName.length < 2) return { error: "Full name must be at least 2 characters." };
  if (!email || !email.includes("@")) return { error: "Valid university email is required." };
  if (!department) return { error: "Department / Office is required." };

  const pwdErr = validateStrongPassword(password);
  if (pwdErr) return { error: pwdErr };

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { error: "An account with this email already exists." };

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
  if (!target || target.role !== "STAFF") return { error: "Staff account not found." };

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

  if (fullName.length < 2) return { error: "Full name must be at least 2 characters." };
  if (!email || !email.includes("@")) return { error: "Valid university email is required." };
  if (!department) return { error: "Department is required." };

  const pwdErr = validateStrongPassword(password);
  if (pwdErr) return { error: pwdErr };

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { error: "An account with this email already exists." };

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

export async function updateOwnProfileAction(rawInput: {
  fullName: string;
  department?: string;
}) {
  const session = await auth();
  const userId = (session?.user as any)?.id;
  if (!userId) return { error: "Unauthorized. Please sign in again." };

  const fullName = String(rawInput?.fullName || "").trim();
  const department = String(rawInput?.department || "").trim();
  if (fullName.length < 2) return { error: "Full name must be at least 2 characters." };

  const updateData: { fullName: string; department?: string } = { fullName };
  if (department.length > 0) updateData.department = department;

  await prisma.user.update({
    where: { id: userId },
    data: updateData,
  });

  revalidatePath("/user/profile");
  revalidatePath("/admin/profile");
  revalidatePath("/user/dashboard");
  revalidatePath("/admin/dashboard");
  return { success: true };
}

export async function changeOwnPasswordAction(rawInput: {
  currentPassword: string;
  newPassword: string;
}) {
  const session = await auth();
  const userId = (session?.user as any)?.id;
  if (!userId) return { error: "Unauthorized. Please sign in again." };

  const currentPassword = String(rawInput?.currentPassword || "");
  const newPassword = String(rawInput?.newPassword || "");

  if (!currentPassword) return { error: "Please enter your current password." };
  const pwdErr = validateStrongPassword(newPassword);
  if (pwdErr) return { error: pwdErr };

  const dbUser = await prisma.user.findUnique({ where: { id: userId } });
  if (!dbUser || !dbUser.passwordHash) return { error: "Account not found." };

  const valid = await argon2.verify(dbUser.passwordHash, currentPassword);
  if (!valid) return { error: "Current password is incorrect." };

  const nextHash = await argon2.hash(newPassword);

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: nextHash },
  });

  revalidatePath("/user/profile");
  revalidatePath("/admin/profile");
  return { success: true };
}

// Email OTP is used ONLY when Primary Admin changes their Login Email (ID)
export async function requestAdminEmailChangeOtpAction(newEmailRaw: string) {
  const admin = await requireRole(["ADMIN"]);
  const dbAdmin = await prisma.user.findUnique({ where: { id: admin.id } });
  if (!dbAdmin) return { error: "Admin account not found." };

  const newEmail = String(newEmailRaw || "").trim().toLowerCase();
  if (!newEmail || !newEmail.includes("@")) {
    return { error: "Please enter a valid new Admin Email (ID)." };
  }
  if (newEmail === dbAdmin.email.toLowerCase()) {
    return { error: "New email is the same as your current Admin Email." };
  }

  const existing = await prisma.user.findUnique({ where: { email: newEmail } });
  if (existing && existing.id !== dbAdmin.id) {
    return { error: "This email is already in use by another account." };
  }

  const otpCode = String(Math.floor(100000 + Math.random() * 900000));
  const nonce = crypto.randomBytes(6).toString("hex");

  await prisma.accountActionToken.deleteMany({
    where: { userId: dbAdmin.id, purpose: "ADMIN_EMAIL_OTP" },
  });

  await prisma.accountActionToken.create({
    data: {
      userId: dbAdmin.id,
      purpose: "ADMIN_EMAIL_OTP",
      token: `${otpCode}:${nonce}`,
      newEmail,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
  });

  await sendSystemEmail({
    to: dbAdmin.email,
    subject: "Presidency University — Admin Email Change OTP",
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#0B2545;margin-top:0;">Admin Email Change Verification</h2>
        <p>Hello <strong>${dbAdmin.fullName}</strong>,</p>
        <p>Use this 6-digit OTP to change your Primary Admin login email to <strong>${newEmail}</strong>:</p>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#A4161A;background:#f8fafc;padding:14px 20px;border-radius:8px;text-align:center;margin:20px 0;">
          ${otpCode}
        </div>
        <p style="font-size:12px;color:#64748b;">This OTP expires in 15 minutes.</p>
      </div>
    `,
  });

  return { success: true, sentTo: dbAdmin.email };
}

export async function verifyAdminEmailChangeOtpAction(otpRaw: string) {
  const admin = await requireRole(["ADMIN"]);
  const code = String(otpRaw || "").trim();
  if (!code) return { error: "Please enter the 6-digit OTP sent to your email." };

  const records = await prisma.accountActionToken.findMany({
    where: {
      userId: admin.id,
      purpose: "ADMIN_EMAIL_OTP",
    },
    orderBy: { createdAt: "desc" },
  });

  const matched = records.find((r) => r.token.startsWith(`${code}:`));
  if (!matched || !matched.newEmail || matched.expiresAt < new Date()) {
    return { error: "Invalid or expired OTP code." };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: admin.id },
      data: { email: matched.newEmail },
    }),
    prisma.accountActionToken.deleteMany({
      where: { userId: admin.id, purpose: "ADMIN_EMAIL_OTP" },
    }),
  ]);

  revalidatePath("/admin/profile");
  revalidatePath("/admin/dashboard");
  return { success: true, newEmail: matched.newEmail };
}


export async function deleteUserByAdminAction(targetUserId: string) {
  try {
    const id = String(targetUserId || "").trim();
    if (!id) {
      return { error: "Invalid user ID." };
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true, fullName: true },
    });

    if (!existing) {
      return { error: "User not found." };
    }

    if (existing.role === "ADMIN") {
      return { error: "Admin accounts cannot be deleted from here." };
    }

    await prisma.$transaction([
      prisma.accountActionToken.deleteMany({ where: { userId: id } }),
      prisma.notification.deleteMany({ where: { userId: id } }),
      prisma.bookingStatusHistory.deleteMany({
        where: {
          OR: [
            { changedById: id },
            { booking: { userId: id } },
          ],
        },
      }),
      prisma.booking.deleteMany({ where: { userId: id } }),
      prisma.user.delete({ where: { id } }),
    ]);

    return { success: true };
  } catch (err: any) {
    return { error: err?.message || "Failed to remove user." };
  }
}

export async function updateUserByAdminAction(input: {
  userId: string;
  fullName: string;
  email: string;
  department?: string | null;
}) {
  await requireRole(["ADMIN"]);

  const userId = String(input?.userId || "").trim();
  const fullName = String(input?.fullName || "").trim();
  const email = String(input?.email || "").trim().toLowerCase();

  if (!userId || fullName.length < 2 || !email.includes("@")) {
    return { error: "Valid user, full name, and email are required." };
  }

  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) {
    return { error: "User account not found." };
  }

  const department =
    String(input?.department ?? existing.department ?? "General").trim() || "General";

  const duplicateEmail = await prisma.user.findFirst({
    where: {
      email,
      NOT: { id: userId },
    },
    select: { id: true },
  });
  if (duplicateEmail) {
    return { error: "Another account already uses this email address." };
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      fullName,
      email,
      department,
    },
  });

  revalidatePath("/admin/faculty");
  revalidatePath("/admin/staff");
  revalidatePath("/admin/students");
  revalidatePath("/admin/dashboard");
  return { success: true };
}
export async function completeAccountSetupAction(
  input: any
): Promise<{ error?: string; role?: string; success?: boolean }> {
  try {
    void input;
    return { error: "Account setup is not configured yet." };
  } catch (err: any) {
    return { error: err?.message || "Failed to complete account setup." };
  }
}