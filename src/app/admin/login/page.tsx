import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminLoginForm } from "@/components/auth/AdminLoginForm";

export default async function AdminLoginPage() {
  const session = await auth();
  const role = (session?.user as any)?.role;

  if (role === "ADMIN" || role === "STAFF") {
    redirect("/admin/dashboard");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <AdminLoginForm />
    </Suspense>
  );
}