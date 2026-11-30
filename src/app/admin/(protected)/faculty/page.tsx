import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminFacultyPage() {
  await requireRole(["ADMIN", "STAFF"]);
  const faculty = await prisma.user.findMany({
    where: { role: "FACULTY" },
    orderBy: { fullName: "asc" },
  }).catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Faculty</h2>
        <p className="text-xs text-slate-500 mt-0.5">Registered faculty members</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Department</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {faculty.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                    No faculty accounts found.
                  </td>
                </tr>
              ) : (
                faculty.map((f: any) => (
                  <tr key={f.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-slate-900">{f.fullName ?? f.name ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{f.email}</td>
                    <td className="px-4 py-3 text-slate-600">{f.department ?? "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


