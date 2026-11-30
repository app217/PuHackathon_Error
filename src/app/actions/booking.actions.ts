"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createBookingSchema, adminDecisionSchema } from "@/validations/booking.schema";
import { computeQueueDetails, isOverlapping } from "@/lib/booking-engine";
import { Prisma } from "@prisma/client";

// 1. USER: Submit a new booking request
export async function createBookingAction(rawInput: unknown) {
  const user = await requireRole(["STUDENT", "FACULTY"]);
  const parsed = createBookingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { error: parsed.error.errors[0].message };
  }

  const { roomId, bookingDate, startTime, endTime, purpose, description } = parsed.data;
  const startDt = new Date(`${bookingDate}T${startTime}:00`);
  const endDt = new Date(`${bookingDate}T${endTime}:00`);
  const dateOnly = new Date(`${bookingDate}T00:00:00.000Z`);

  if (startDt >= endDt) {
    return { error: "End time must be strictly after start time." };
  }
  if (startDt < new Date()) {
    return { error: "Cannot book a time slot in the past." };
  }

  return await prisma.$transaction(
    async (tx) => {
      const room = await tx.room.findUnique({ where: { id: roomId } });
      if (!room || room.isArchived) {
        return { error: "Selected room is unavailable." };
      }
      // Prevent same user from submitting duplicate PENDING/APPROVED request for overlapping slot in same room
      const existingUserBooking = await tx.booking.findFirst({
        where: {
          userId: user.id,
          roomId,
          bookingDate: dateOnly,
          status: { in: ["PENDING", "APPROVED"] },
          startTime: { lt: endDt },
          endTime: { gt: startDt },
        },
      });

      if (existingUserBooking) {
        return {
          error:
            existingUserBooking.status === "APPROVED"
              ? "You already have an approved booking for this room and time slot."
              : "You already have a pending request for this room and time slot. You can request again only if it is rejected.",
        };
      }

      // Check if an APPROVED booking already locks this slot
      const conflictingApproved = await tx.booking.findFirst({
        where: {
          roomId,
          bookingDate: dateOnly,
          status: "APPROVED",
          startTime: { lt: endDt },
          endTime: { gt: startDt },
        },
      });

      if (conflictingApproved) {
        return { error: "This room is already approved and booked for the selected time slot." };
      }

      const count = await tx.booking.count();
      const bookingCode = `BK-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`;

      const newBooking = await tx.booking.create({
        data: {
          bookingCode,
          userId: user.id,
          roomId,
          bookingDate: dateOnly,
          startTime: startDt,
          endTime: endDt,
          purpose,
          description,
          status: "PENDING",
          statusHistory: {
            create: {
              changedById: user.id,
              newStatus: "PENDING",
              reason: "Initial booking request submitted",
            },
          },
        },
      });

      // Calculate initial queue position
      const sameDayBookings = await tx.booking.findMany({
        where: { roomId, bookingDate: dateOnly, status: "PENDING" },
      });
      const { serialNumber } = computeQueueDetails(newBooking, sameDayBookings);

      // Notify requesting user
      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Booking Request Submitted",
          message: `Request ${bookingCode} for Room ${room.roomNumber} on ${bookingDate} (${startTime}-${endTime}) is Pending. Queue Serial #${serialNumber}.`,
          link: "/my-bookings",
        },
      });

      // Notify all Admins
      const admins = await tx.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            title: "New Room Booking Request",
            message: `${user.name} (${user.role}) requested Room ${room.roomNumber} on ${bookingDate} (${startTime}-${endTime}).`,
            link: "/admin/bookings",
          })),
        });
      }

      revalidatePath("/dashboard");
      revalidatePath("/rooms");
      revalidatePath("/my-bookings");
      return { success: true, bookingCode, serialNumber };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

// 2. USER: Cancel own pending/future booking & recalculate queue
export async function cancelOwnBookingAction(bookingId: string) {
  const user = await requireRole(["STUDENT", "FACULTY"]);

  return await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { room: true },
    });

    if (!booking || booking.userId !== user.id) {
      return { error: "Unauthorized or booking not found." };
    }
    if (booking.status === "CANCELLED" || booking.status === "REJECTED") {
      return { error: "Booking is already closed." };
    }
    if (booking.startTime <= new Date()) {
      return { error: "Past or ongoing bookings cannot be cancelled." };
    }

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: "CANCELLED",
        statusHistory: {
          create: {
            changedById: user.id,
            oldStatus: booking.status,
            newStatus: "CANCELLED",
            reason: "Cancelled by requester",
          },
        },
      },
    });

    // Notify Admins
    const admins = await tx.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    if (admins.length > 0) {
      await tx.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          title: "Booking Cancelled by User",
          message: `${user.name} cancelled booking ${booking.bookingCode} for Room ${booking.room.roomNumber}.`,
          link: "/admin/bookings",
        })),
      });
    }

    // Recalculate queue for remaining overlapping PENDING requests and notify them
    await notifyQueueShifts(tx, booking.roomId, booking.bookingDate, booking.startTime, booking.endTime, booking.room.roomNumber);

    revalidatePath("/my-bookings");
    revalidatePath("/dashboard");
    revalidatePath("/rooms");
    return { success: true };
  });
}

// 3. ADMIN: Approve Booking (Enforces strict conflict lock)
export async function approveBookingAction(bookingId: string) {
  const admin = await requireRole(["ADMIN"]);

  return await prisma.$transaction(
    async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { room: true, user: true },
      });

      if (!booking) return { error: "Booking not found." };
      if (booking.status !== "PENDING") return { error: "Only pending bookings can be approved." };

      // Strict Concurrency Conflict Check
      const conflict = await tx.booking.findFirst({
        where: {
          id: { not: bookingId },
          roomId: booking.roomId,
          bookingDate: booking.bookingDate,
          status: "APPROVED",
          startTime: { lt: booking.endTime },
          endTime: { gt: booking.startTime },
        },
      });

      if (conflict) {
        return {
          error: `Scheduling conflict detected with already approved booking ${conflict.bookingCode}.`,
        };
      }

      await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: "APPROVED",
          statusHistory: {
            create: {
              changedById: admin.id,
              oldStatus: "PENDING",
              newStatus: "APPROVED",
              reason: "Approved by administrator",
            },
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: booking.userId,
          title: "Booking Approved!",
          message: `Your booking ${booking.bookingCode} for Room ${booking.room.roomNumber} has been approved.`,
          link: "/my-bookings",
        },
      });

      revalidatePath("/admin/bookings");
      revalidatePath("/dashboard");
      revalidatePath("/my-bookings");
      return { success: true };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

// 4. ADMIN: Reject or Administratively Cancel Booking (Requires mandatory reason)
export async function adminRejectOrCancelAction(rawInput: unknown) {
  const admin = await requireRole(["ADMIN"]);
  const parsed = adminDecisionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { error: parsed.error.errors[0].message };
  }

  const { bookingId, action, reason } = parsed.data; // action: "REJECTED" | "CANCELLED"

  return await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { room: true },
    });

    if (!booking) return { error: "Booking not found." };

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: action,
        adminFeedback: reason,
        statusHistory: {
          create: {
            changedById: admin.id,
            oldStatus: booking.status,
            newStatus: action,
            reason,
          },
        },
      },
    });

    await tx.notification.create({
      data: {
        userId: booking.userId,
        title: action === "REJECTED" ? "Booking Request Rejected" : "Booking Cancelled by Admin",
        message: `Booking ${booking.bookingCode} (Room ${booking.room.roomNumber}) was ${action.toLowerCase()}. Reason: ${reason}`,
        link: "/my-bookings",
      },
    });

    await notifyQueueShifts(tx, booking.roomId, booking.bookingDate, booking.startTime, booking.endTime, booking.room.roomNumber);

    revalidatePath("/admin/bookings");
    revalidatePath("/my-bookings");
    revalidatePath("/dashboard");
    return { success: true };
  });
}

// Helper: Notify remaining queue members when their serial number advances
async function notifyQueueShifts(
  tx: Prisma.TransactionClient,
  roomId: string,
  bookingDate: Date,
  startTime: Date,
  endTime: Date,
  roomNumber: string
) {
  const remainingPending = await tx.booking.findMany({
    where: { roomId, bookingDate, status: "PENDING" },
    orderBy: { createdAt: "asc" },
  });

  const affected = remainingPending.filter((b) =>
    isOverlapping(b.startTime, b.endTime, startTime, endTime)
  );

  for (const item of affected) {
    const { serialNumber } = computeQueueDetails(item, remainingPending);
    await tx.notification.create({
      data: {
        userId: item.userId,
        title: "Queue Position Updated",
        message: `Your queue serial number for Room ${roomNumber} (${item.bookingCode}) is now #${serialNumber}.`,
        link: "/my-bookings",
      },
    });
  }
}