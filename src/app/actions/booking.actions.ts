"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { computeQueueDetails, isOverlapping } from "@/lib/booking-engine";
import { Prisma } from "@prisma/client";

async function findAlternativeRooms(
  excludeRoomId: string,
  dateOnly: Date,
  startDt: Date,
  endDt: Date
) {
  const candidateRooms = await prisma.room.findMany({
    where: { id: { not: excludeRoomId }, isArchived: false },
    include: {
      features: true,
      bookings: {
        where: {
          bookingDate: dateOnly,
          status: { in: ["PENDING", "APPROVED"] },
        },
      },
    },
    orderBy: { roomNumber: "asc" },
  });

  return candidateRooms
    .filter((r) => {
      const buf = r.bufferMinutes ?? 0;
      return !r.bookings.some((b) =>
        isOverlapping(startDt, endDt, b.startTime, b.endTime, b.status === "APPROVED" ? buf : 0)
      );
    })
    .slice(0, 4)
    .map((r) => ({
      id: r.id,
      roomNumber: r.roomNumber,
      building: r.building,
      floor: r.floor,
      capacity: r.capacity,
      features: r.features.map((f) => f.name),
    }));
}

function buildOccurrenceDates(
  startDateStr: string,
  startTime: string,
  endTime: string,
  repeatWeeks: number,
  selectedDaysOfWeek: number[]
) {
  const occurrences: { startDt: Date; endDt: Date; dateStr: string; dateOnly: Date }[] = [];
  const anchor = new Date(`${startDateStr}T00:00:00`);
  if (Number.isNaN(anchor.getTime())) return occurrences;

  const daysSet =
    Array.isArray(selectedDaysOfWeek) && selectedDaysOfWeek.length > 0
      ? new Set(selectedDaysOfWeek.map((d) => Number(d)))
      : new Set([anchor.getDay()]);

  const totalDays = Math.min(120, Math.max(1, repeatWeeks * 7));

  for (let offset = 0; offset < totalDays; offset++) {
    const candidateDay = new Date(anchor.getTime() + offset * 24 * 60 * 60 * 1000);
    if (!daysSet.has(candidateDay.getDay())) continue;

    const yyyy = candidateDay.getFullYear();
    const mm = String(candidateDay.getMonth() + 1).padStart(2, "0");
    const dd = String(candidateDay.getDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;

    const startDt = new Date(`${dateStr}T${startTime}:00`);
    const endDt = new Date(`${dateStr}T${endTime}:00`);
    if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime()) || startDt >= endDt) {
      continue;
    }

    const dateOnly = new Date(`${dateStr}T00:00:00.000Z`);
    occurrences.push({ startDt, endDt, dateStr, dateOnly });
  }

  return occurrences;
}

export async function createBookingAction(rawInput: any) {
  const user = await requireRole(["STUDENT", "FACULTY"]);

  
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { isBlocked: true, blockedUntil: true, blockedReason: true },
  });

  if (dbUser?.isBlocked) {
    const now = new Date();
    if (dbUser.blockedUntil && dbUser.blockedUntil <= now) {
      await prisma.user.update({
        where: { id: user.id },
        data: { isBlocked: false, blockedUntil: null, blockedReason: null },
      });
    } else {
      const untilText = dbUser.blockedUntil
        ? ` until ${dbUser.blockedUntil.toLocaleString()}`
        : " permanently";
      return {
        error: `Your booking access is banned${untilText}.${dbUser.blockedReason ? ` Reason: ${dbUser.blockedReason}` : ""}`,
      };
    }
  }
const roomId = String(rawInput?.roomId || "").trim();
  const bookingDate = String(rawInput?.bookingDate || "").trim();
  const startTime = String(rawInput?.startTime || "").trim();
  const endTime = String(rawInput?.endTime || "").trim();
  const purpose = String(rawInput?.purpose || "").trim();
  const description = rawInput?.description ? String(rawInput.description).trim() : null;

  const isSemesterRecurring =
    user.role === "FACULTY" && Boolean(rawInput?.isSemesterRecurring);
  const repeatWeeks = isSemesterRecurring
    ? Math.min(16, Math.max(2, Number(rawInput?.repeatWeeks || 12) || 12))
    : 1;
  const repeatDaysOfWeek: number[] = Array.isArray(rawInput?.repeatDaysOfWeek)
    ? rawInput.repeatDaysOfWeek.map((n: any) => Number(n)).filter((n: number) => n >= 0 && n <= 6)
    : [];

  if (!roomId || !bookingDate || !startTime || !endTime || purpose.length < 2) {
    return { error: "Please provide room, date, start/end time, and a valid purpose." };
  }

  const occurrences = isSemesterRecurring
    ? buildOccurrenceDates(bookingDate, startTime, endTime, repeatWeeks, repeatDaysOfWeek, rawInput?.daySchedules)
    : (() => {
        const s = new Date(`${bookingDate}T${startTime}:00`);
        const e = new Date(`${bookingDate}T${endTime}:00`);
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || s >= e) return [];
        return [{ startDt: s, endDt: e, dateStr: bookingDate, dateOnly: new Date(`${bookingDate}T00:00:00.000Z`) }];
      })();

  if (occurrences.length === 0) {
    return { error: "Invalid time range or recurring schedule." };
  }

  // Faculty single booking => auto APPROVED
  // Faculty semester recurring => goes to ADMIN as PENDING
  // Student booking => goes to ADMIN as PENDING
  const autoApprove = user.role === "FACULTY" && !isSemesterRecurring;
  const initialStatus = autoApprove ? "APPROVED" : "PENDING";
  const recurringGroupId =
    occurrences.length > 1 ? `SEM-${crypto.randomUUID().slice(0, 8).toUpperCase()}` : null;

  const createdCodes: string[] = [];

  for (const occ of occurrences) {
    const { startDt, endDt, dateStr, dateOnly } = occ;

    const stepResult = await prisma.$transaction(
      async (tx) => {
        const room = await tx.room.findUnique({ where: { id: roomId } });
        if (!room || room.isArchived) {
          return { error: "Selected room is unavailable." };
        }

        // Prevent the SAME user from requesting/booking the same overlapping slot again
        const existingUserBookings = await tx.booking.findMany({
          where: {
            userId: user.id,
            roomId,
            bookingDate: dateOnly,
            status: { in: ["PENDING", "APPROVED"] },
          },
        });

        const duplicateForSameUser = existingUserBookings.some((b) =>
          isOverlapping(startDt, endDt, b.startTime, b.endTime, 0)
        );

        if (duplicateForSameUser) {
          return {
            error: `You already have an active request/booking for Room ${room.roomNumber} on ${dateStr} during ${startTime}-${endTime}.`,
          };
        }

        // Block if ANY approved booking already occupies this time
        const approvedDayBookings = await tx.booking.findMany({
          where: {
            roomId,
            bookingDate: dateOnly,
            status: "APPROVED",
          },
        });

        const hasApprovedConflict = approvedDayBookings.some((b) =>
          isOverlapping(startDt, endDt, b.startTime, b.endTime, 0)
        );

        if (hasApprovedConflict) {
          return {
            error: `Room ${room.roomNumber} is already approved/booked on ${dateStr} for ${startTime}-${endTime}.`,
            suggestedRooms: await findAlternativeRooms(roomId, dateOnly, startDt, endDt),
          };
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
            purpose: isSemesterRecurring
              ? `[Semester Recurring ${repeatWeeks}w] ${purpose}`
              : purpose,
            description,
            status: initialStatus,
            recurringGroupId,
            statusHistory: {
              create: {
                changedById: user.id,
                oldStatus: null,
                newStatus: initialStatus,
                reason: autoApprove
                  ? "Auto-approved for Faculty single session"
                  : isSemesterRecurring
                  ? `Semester recurring request (${repeatWeeks} weeks) awaiting Admin approval`
                  : "Booking request submitted to queue",
              },
            },
          },
        });

        const sameDayPending = await tx.booking.findMany({
          where: { roomId, bookingDate: dateOnly, status: "PENDING" },
        });
        const { serialNumber } = computeQueueDetails(newBooking, sameDayPending);

        if (occurrences.length === 1 || occ === occurrences[0]) {
          await tx.notification.create({
            data: {
              userId: user.id,
              title: autoApprove
                ? "Booking Confirmed"
                : isSemesterRecurring
                ? "Semester Recurring Request Sent to Admin"
                : "Booking Request Added to Queue",
              message: autoApprove
                ? `Booking ${bookingCode} for Room ${room.roomNumber} on ${dateStr} (${startTime}-${endTime}) is APPROVED.`
                : isSemesterRecurring
                ? `Semester recurring request (${occurrences.length} sessions) for Room ${room.roomNumber} starting ${dateStr} was sent for Admin approval.`
                : `Request ${bookingCode} for Room ${room.roomNumber} on ${dateStr} (${startTime}-${endTime}) is PENDING. Queue Serial #${serialNumber}.`,
              link: "/user/bookings",
            },
          });
        }

        return { success: true, bookingCode, serialNumber };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    if ("error" in stepResult && stepResult.error) {
      return stepResult;
    }
    if (stepResult.bookingCode) {
      createdCodes.push(stepResult.bookingCode);
    }
  }

  if (!autoApprove) {
    const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          title: isSemesterRecurring
            ? "Semester Recurring Booking Request"
            : "New Room Booking Request",
          message: `${user.name} (${user.role}) requested Room ${startTime}-${endTime} (${createdCodes.length} slot${createdCodes.length > 1 ? "s" : ""}).`,
          link: "/admin/bookings",
        })),
      });
    }
  }

  revalidatePath("/user/rooms");
  revalidatePath("/user/bookings");
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/dashboard");

  return {
    success: true,
    bookingCode: createdCodes[0],
    createdCount: createdCodes.length,
    autoApproved: autoApprove,
    sentToAdmin: !autoApprove,
  };
}

export async function cancelOwnBookingAction(bookingId: string) {
  const user = await requireRole(["STUDENT", "FACULTY"]);

  
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { isBlocked: true, blockedUntil: true, blockedReason: true },
  });

  if (dbUser?.isBlocked) {
    const now = new Date();
    if (dbUser.blockedUntil && dbUser.blockedUntil <= now) {
      await prisma.user.update({
        where: { id: user.id },
        data: { isBlocked: false, blockedUntil: null, blockedReason: null },
      });
    } else {
      const untilText = dbUser.blockedUntil
        ? ` until ${dbUser.blockedUntil.toLocaleString()}`
        : " permanently";
      return {
        error: `Your booking access is banned${untilText}.${dbUser.blockedReason ? ` Reason: ${dbUser.blockedReason}` : ""}`,
      };
    }
  }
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
    if (booking.endTime <= new Date()) {
      return { error: "Completed bookings cannot be cancelled." };
    }

                const wasApproved = booking.status === "APPROVED";

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: "CANCELLED",
        adminFeedback: "Cancelled by requester",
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

    if (wasApproved) {
      await tx.user.update({
        where: { id: user.id },
        data: {
          approvedCancelCount: { increment: 1 },
        },
      });
    }

    await notifyQueueShifts(
      tx,
      booking.roomId,
      booking.bookingDate,
      booking.startTime,
      booking.endTime,
      booking.room.roomNumber
    );

    revalidatePath("/user/bookings");
    revalidatePath("/user/rooms");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin/dashboard");
    return { success: true };
  });
}

export async function approveBookingAction(bookingId: string) {
  const actor = await requireRole(["ADMIN", "STAFF"]);

  return await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { room: true, user: true },
    });

    if (!booking) return { error: "Booking not found." };
    if (booking.status !== "PENDING") {
      return { error: `Booking is already ${booking.status}.` };
    }

    const approvedToday = await tx.booking.findMany({
      where: {
        id: { not: booking.id },
        roomId: booking.roomId,
        bookingDate: booking.bookingDate,
        status: "APPROVED",
      },
    });

    const hasConflict = approvedToday.some((b) =>
      isOverlapping(booking.startTime, booking.endTime, b.startTime, b.endTime, 0)
    );

    if (hasConflict) {
      return {
        error: `Room ${booking.room.roomNumber} already has an approved booking overlapping this time window.`,
      };
    }

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: "APPROVED",
        statusHistory: {
          create: {
            changedById: actor.id,
            oldStatus: "PENDING",
            newStatus: "APPROVED",
            reason: "Approved by admin",
          },
        },
      },
    });

    await tx.notification.create({
      data: {
        userId: booking.userId,
        title: "Booking Request Approved",
        message: `Your booking ${booking.bookingCode} for Room ${booking.room.roomNumber} has been approved.`,
        link: "/user/bookings",
      },
    });

    await notifyQueueShifts(
      tx,
      booking.roomId,
      booking.bookingDate,
      booking.startTime,
      booking.endTime,
      booking.room.roomNumber
    );

    revalidatePath("/admin/bookings");
    revalidatePath("/admin/dashboard");
    revalidatePath("/user/bookings");
    revalidatePath("/user/rooms");
    return { success: true };
  });
}

export async function rejectOrCancelBookingAction(rawInput: {
  bookingId: string;
  action: "REJECTED" | "CANCELLED";
  reason: string;
}) {
  const actor = await requireRole(["ADMIN", "STAFF"]);
  const bookingId = String(rawInput?.bookingId || "").trim();
  const action = rawInput?.action === "CANCELLED" ? "CANCELLED" : "REJECTED";
  const reason = String(rawInput?.reason || "").trim();

  if (!bookingId || reason.length < 3) {
    return { error: "Booking ID and valid reason are required." };
  }

  return await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { room: true },
    });

    if (!booking) return { error: "Booking not found." };
    if (booking.status === "REJECTED" || booking.status === "CANCELLED") {
      return { error: "Booking is already closed." };
    }

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: action,
        adminFeedback: reason,
        statusHistory: {
          create: {
            changedById: actor.id,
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
        message: `Your booking ${booking.bookingCode} for Room ${booking.room.roomNumber} was ${action.toLowerCase()}. Reason: ${reason}`,
        link: "/user/bookings",
      },
    });

    await notifyQueueShifts(
      tx,
      booking.roomId,
      booking.bookingDate,
      booking.startTime,
      booking.endTime,
      booking.room.roomNumber
    );

    revalidatePath("/admin/bookings");
    revalidatePath("/admin/dashboard");
    revalidatePath("/user/bookings");
    revalidatePath("/user/rooms");
    return { success: true };
  });
}

export async function emergencyShiftBookingAction(rawInput: {
  bookingId: string;
  targetRoomId: string;
  reason: string;
}) {
  const actor = await requireRole(["ADMIN", "STAFF"]);
  const bookingId = String(rawInput?.bookingId || "").trim();
  const targetRoomId = String(rawInput?.targetRoomId || "").trim();
  const reason = String(rawInput?.reason || "").trim();

  if (!bookingId || !targetRoomId || reason.length < 3) {
    return { error: "Booking, target room, and reason are required." };
  }

  return await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { room: true },
    });
    if (!booking) return { error: "Booking not found." };

    const targetRoom = await tx.room.findUnique({
      where: { id: targetRoomId },
    });
    if (!targetRoom || targetRoom.isArchived) {
      return { error: "Target room is unavailable." };
    }

    const targetDayBookings = await tx.booking.findMany({
      where: {
        id: { not: booking.id },
        roomId: targetRoom.id,
        bookingDate: booking.bookingDate,
        status: "APPROVED",
      },
    });

    const hasConflict = targetDayBookings.some((b) =>
      isOverlapping(booking.startTime, booking.endTime, b.startTime, b.endTime, 0)
    );
    if (hasConflict) {
      return { error: `Room ${targetRoom.roomNumber} has a conflict for this slot.` };
    }

    const oldRoomNumber = booking.room.roomNumber;

    await tx.booking.update({
      where: { id: booking.id },
      data: {
        roomId: targetRoom.id,
        adminFeedback: `Shifted from Room ${oldRoomNumber} to Room ${targetRoom.roomNumber}: ${reason}`,
        statusHistory: {
          create: {
            changedById: actor.id,
            oldStatus: booking.status,
            newStatus: booking.status,
            reason: `Emergency shift from Room ${oldRoomNumber} to Room ${targetRoom.roomNumber} (${reason})`,
          },
        },
      },
    });

    await tx.notification.create({
      data: {
        userId: booking.userId,
        title: "Room Shifted by Admin",
        message: `Your booking ${booking.bookingCode} moved from Room ${oldRoomNumber} to Room ${targetRoom.roomNumber}. Reason: ${reason}`,
        link: "/user/bookings",
      },
    });

    revalidatePath("/admin/bookings");
    revalidatePath("/admin/dashboard");
    revalidatePath("/user/bookings");
    revalidatePath("/user/rooms");
    return { success: true };
  });
}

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
    isOverlapping(b.startTime, b.endTime, startTime, endTime, 0)
  );

  for (const item of affected) {
    const { serialNumber } = computeQueueDetails(item, remainingPending);
    await tx.notification.create({
      data: {
        userId: item.userId,
        title: "Queue Position Updated",
        message: `Your queue serial number for Room ${roomNumber} (${item.bookingCode}) is now #${serialNumber}.`,
        link: "/user/bookings",
      },
    });
  }
}
export async function clearFixedRoutineBookingsAction() {
  try {
    await requireRole(["ADMIN"]);

    const fixedBookings = await prisma.booking.findMany({
      where: { purpose: { startsWith: "[Fixed Class]" } },
      select: { id: true },
    });

    const ids = fixedBookings.map((b) => b.id);
    if (ids.length > 0) {
      await prisma.$transaction(async (tx) => {
        await tx.bookingStatusHistory.deleteMany({
          where: { bookingId: { in: ids } },
        });
        await tx.booking.deleteMany({
          where: { id: { in: ids } },
        });
      });
    }

    revalidatePath("/admin/bookings");
    revalidatePath("/admin/dashboard");
    revalidatePath("/user/rooms");
    revalidatePath("/user/bookings");

    return { success: true, deletedCount: ids.length };
  } catch (err: any) {
    return { error: err?.message || "Failed to clear fixed routine bookings." };
  }
}

