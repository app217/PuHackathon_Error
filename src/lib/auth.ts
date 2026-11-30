import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { redirect } from "next/navigation";
import { z } from "zod";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";

export type AppRole = "STUDENT" | "FACULTY" | "STAFF" | "ADMIN";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: AppRole;
  department: string;
  studentId: string | null;
  isBlocked: boolean;
}

const loginSchema = z.object({
  identifier: z.string().trim().min(1).optional(),
  email: z.string().trim().min(1).optional(),
  password: z.string().min(1),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      credentials: {
        identifier: { label: "Student ID or University Email", type: "text" },
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const rawId = (parsed.data.identifier ?? parsed.data.email ?? "").trim();
        if (!rawId) return null;

        const normalizedEmail = rawId.toLowerCase();

        const user = await prisma.user.findFirst({
          where: {
            OR: [{ email: normalizedEmail }, { studentId: rawId }],
          },
        });

        if (!user || !user.passwordHash) return null;
        if (user.isBlocked) return null;

        const isValid = await argon2.verify(user.passwordHash, parsed.data.password);
        if (!isValid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.fullName,
          role: user.role,
          department: user.department,
          studentId: user.studentId,
          isBlocked: user.isBlocked,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.department = (user as any).department;
        token.studentId = (user as any).studentId;
        token.isBlocked = Boolean((user as any).isBlocked);
      }

      if (token?.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: String(token.id) },
          select: {
            isBlocked: true,
            role: true,
            department: true,
            studentId: true,
            email: true,
            fullName: true,
          },
        });
        if (!dbUser || dbUser.isBlocked) {
          token.isBlocked = true;
        } else {
          token.isBlocked = false;
          token.role = dbUser.role;
          token.department = dbUser.department;
          token.studentId = dbUser.studentId;
          token.email = dbUser.email;
          token.name = dbUser.fullName;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).department = token.department;
        (session.user as any).studentId = token.studentId;
        (session.user as any).isBlocked = Boolean(token.isBlocked);
      }
      return session;
    },
  },
});

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await auth();
  const u = session?.user as any;
  if (!u?.id) return null;

  if (u.isBlocked) {
    redirect("/login?blocked=1");
  }

  return {
    id: String(u.id),
    email: String(u.email || ""),
    name: String(u.name || "User"),
    role: (u.role as AppRole) || "STUDENT",
    department: String(u.department || ""),
    studentId: u.studentId ? String(u.studentId) : null,
    isBlocked: Boolean(u.isBlocked),
  };
}

export async function requireRole(allowedRoles: AppRole[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    if (allowedRoles.includes("ADMIN") || allowedRoles.includes("STAFF")) {
      redirect("/admin/login");
    }
    redirect("/login");
  }
  if (!allowedRoles.includes(user.role)) {
    if (user.role === "ADMIN" || user.role === "STAFF") {
      redirect("/admin/dashboard");
    }
    redirect("/user/dashboard");
  }
  return user;
}