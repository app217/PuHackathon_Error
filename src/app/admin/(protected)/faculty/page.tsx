import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminFacultyClient } from "@/components/admin/AdminFacultyClient";

export default async function AdminFacultyPage() {
  const actor = await requireRole(["ADMIN", "STAFF"]);
  const faculty = await prisma.user
    .findMany({
      where: { role: "FACULTY" },
      orderBy: { fullName: "asc" },
    })
    .catch(() => []);

  return <AdminFacultyClient faculty={faculty} canAddFaculty={actor.role === "ADMIN"} />;
}
