import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { redirect } from "next/navigation";
import { z } from "zod";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";

export type AppRole = "STUDENT" | "FACULTY" | "ADMIN";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: AppRole;
  department: string;
  studentId: string | null;
}

const loginSchema = z.object({
  email: z.string().email(),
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
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.trim().toLowerCase();
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.passwordHash) return null;

        const isValid = await argon2.verify(user.passwordHash, parsed.data.password);
        if (!isValid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.fullName,
          role: user.role,
          department: user.department,
          studentId: user.studentId,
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
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).department = token.department;
        (session.user as any).studentId = token.studentId;
      }
      return session;
    },
  },
});

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await auth();
  const u = session?.user as any;
  if (!u?.id) return null;

  return {
    id: String(u.id),
    email: String(u.email || ""),
    name: String(u.name || "User"),
    role: (u.role as AppRole) || "STUDENT",
    department: String(u.department || ""),
    studentId: u.studentId ? String(u.studentId) : null,
  };
}

export async function requireRole(allowedRoles: AppRole[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!allowedRoles.includes(user.role)) {
    redirect(user.role === "ADMIN" ? "/admin/dashboard" : "/user/dashboard");
  }
  return user;
}