"use server";

import crypto from "crypto";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { validateStrongPassword } from "@/lib/password-policy";
import { sendSystemEmail } from "@/lib/mailer";

const STUDENT_EMAIL_DOMAIN = "@student.presidency.edu.bd";

function normalizeStudentEmail(raw: string) {
  return String(raw || "").trim().toLowerCase();
}

export async function sendRegistrationOtpAction(rawInput: {
  fullName: string;
  studentId: string;
  email: string;
  department: string;
  password: string;
}) {
  try {
    const fullName = String(rawInput?.fullName || "").trim();
    const studentId = String(rawInput?.studentId || "").trim();
    const email = normalizeStudentEmail(rawInput?.email || "");
    const department = String(rawInput?.department || "").trim();
    const password = String(rawInput?.password || "");

    if (!fullName || !studentId || !email || !department || !password) {
      return { error: "All fields are required before requesting an OTP." };
    }

    if (!email.endsWith(STUDENT_EMAIL_DOMAIN) || email.split("@")[0].length < 2) {
      return {
        error: `Student email must end with ${STUDENT_EMAIL_DOMAIN} (e.g. yourname${STUDENT_EMAIL_DOMAIN}).`,
      };
    }

    const pwdErr = validateStrongPassword(password);
    if (pwdErr) {
      return { error: pwdErr };
    }

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return { error: "An account with this university email already exists." };
    }

    const existingStudentId = await prisma.user.findUnique({ where: { studentId } });
    if (existingStudentId) {
      return { error: "This Student ID is already registered." };
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const nonce = crypto.randomBytes(6).toString("hex");
    const passwordHash = await argon2.hash(password);

    const payload = JSON.stringify({
      fullName,
      studentId,
      email,
      department,
      passwordHash,
    });

    await prisma.accountActionToken.deleteMany({
      where: {
        purpose: "STUDENT_REGISTER_OTP",
        newEmail: email,
      },
    });

    await prisma.accountActionToken.create({
      data: {
        userId: null,
        purpose: "STUDENT_REGISTER_OTP",
        token: `${otpCode}:${nonce}`,
        newEmail: email,
        newPassHash: payload,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    await sendSystemEmail({
      to: email,
      subject: "Presidency University — Student Account Registration OTP",
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0B2545;margin-top:0;">Presidency University Room Booking System</h2>
          <p>Hello <strong>${fullName}</strong> (ID: <strong>${studentId}</strong>),</p>
          <p>Use this 6-digit verification code to complete your Student account registration:</p>
          <div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#A4161A;background:#f8fafc;padding:14px 20px;border-radius:8px;text-align:center;margin:20px 0;">
            ${otpCode}
          </div>
          <p style="font-size:12px;color:#64748b;">This OTP expires in 15 minutes.</p>
        </div>
      `,
    });

    return { success: true, sentTo: email };
  } catch (err: any) {
    return { error: err?.message || "Failed to send OTP. Please try again." };
  }
}

export async function verifyAndRegisterStudentAction(rawInput: {
  email: string;
  otp: string;
}) {
  try {
    const email = normalizeStudentEmail(rawInput?.email || "");
    const otp = String(rawInput?.otp || "").trim();

    if (!email || !otp) {
      return { error: "Email and 6-digit OTP are required." };
    }

    const records = await prisma.accountActionToken.findMany({
      where: {
        purpose: "STUDENT_REGISTER_OTP",
        newEmail: email,
      },
      orderBy: { createdAt: "desc" },
    });

    const matched = records.find((r) => r.token.startsWith(`${otp}:`));
    if (!matched || !matched.newPassHash || matched.expiresAt < new Date()) {
      return { error: "Invalid or expired OTP code." };
    }

    let parsed: {
      fullName: string;
      studentId: string;
      email: string;
      department: string;
      passwordHash: string;
    };

    try {
      parsed = JSON.parse(matched.newPassHash);
    } catch {
      return { error: "Registration session expired. Please request a new OTP." };
    }

    const existingEmail = await prisma.user.findUnique({ where: { email: parsed.email } });
    if (existingEmail) {
      return { error: "An account with this email already exists." };
    }

    const existingStudentId = await prisma.user.findUnique({ where: { studentId: parsed.studentId } });
    if (existingStudentId) {
      return { error: "This Student ID is already registered." };
    }

    await prisma.$transaction([
      prisma.user.create({
        data: {
          fullName: parsed.fullName,
          studentId: parsed.studentId,
          email: parsed.email,
          department: parsed.department,
          passwordHash: parsed.passwordHash,
          role: "STUDENT",
          isBlocked: false,
          emailVerified: new Date(),
        },
      }),
      prisma.accountActionToken.deleteMany({
        where: {
          purpose: "STUDENT_REGISTER_OTP",
          newEmail: parsed.email,
        },
      }),
    ]);

    return { success: true };
  } catch (err: any) {
    return { error: err?.message || "Could not verify OTP and create account." };
  }
}

export async function registerAction(rawInput: {
  fullName: string;
  email: string;
  password: string;
  department: string;
  role?: "STUDENT";
  studentId?: string;
}) {
  const email = normalizeStudentEmail(rawInput?.email || "");
  if (!email.endsWith(STUDENT_EMAIL_DOMAIN)) {
    return { error: `Student email must end with ${STUDENT_EMAIL_DOMAIN}.` };
  }
  return { error: "Please verify your email with the 6-digit OTP first to complete registration." };
}

export async function logoutAction() {
  try {
    const authModule = await import("@/lib/auth").catch(() => null);
    if (authModule && typeof (authModule as any).signOut === "function") {
      await (authModule as any).signOut({ redirectTo: "/admin/login" });
      return;
    }
  } catch (err: any) {
    if (err?.digest?.startsWith("NEXT_REDIRECT")) {
      throw err;
    }
  }

  const { redirect } = await import("next/navigation");
  redirect("/admin/login");
}

export async function loginAction(
  emailOrInput: any,
  _password?: string
): Promise<{ error?: string; role?: string; success?: boolean }> {
  try {
    void emailOrInput;
    void _password;
    return { error: "Please sign in using the login form." };
  } catch (err: any) {
    return { error: err?.message || "Login failed." };
  }
}