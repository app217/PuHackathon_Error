import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PortalShell } from "@/components/layout/PortalShell";

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(["STUDENT", "FACULTY"]);
  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return (
    <PortalShell portalType="USER" user={user} notifications={notifications}>
      {children}
    </PortalShell>
  );
}