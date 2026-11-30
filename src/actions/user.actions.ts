import { prisma } from "@/lib/prisma";
export * from "@/app/actions/user.actions";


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