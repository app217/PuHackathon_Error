import React from "react";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PortalShell } from "@/components/layout/PortalShell";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(["ADMIN", "STAFF"]);

  const notifications = await prisma.notification
    .findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    })
    .catch(() => []);

  return (
    <PortalShell portalType="ADMIN" user={user} notifications={notifications}>
      {children}
    </PortalShell>
  );
}
