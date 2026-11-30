"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export interface DayTimeSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface FixedClassSchedulePayload {
  enabled?: boolean;
  daysOfWeek?: number[];
  daySchedules?: DayTimeSlot[];
  startDate?: string;
  startTime?: string;
  endTime?: string;
  weeks?: number;
  label?: string;
  semesterName?: string;
  sectionNo?: string;
  facultyId?: string;
  facultyName?: string;
}

export interface RoomPayload {
  roomNumber: string;
  category?: "CLASSROOM" | "LAB" | "SEMINAR" | string;
  building: string;
  floor: string;
  capacity: number | string;
  description?: string;
  features?: string[];
  fixedSchedule?: FixedClassSchedulePayload;
}

function normalizeFeatures(features?: string[]): string[] {
  if (!Array.isArray(features)) return [];
  const cleaned = features
    .map((f) => String(f ?? "").trim())
    .filter(Boolean);
  return Array.from(new Set(cleaned));
}

function buildFixedOccurrences(schedule: FixedClassSchedulePayload) {
  const occurrences: { startDt: Date; endDt: Date; dateOnly: Date }[] = [];
  const startDateStr = String(schedule.startDate || "").trim();
  const fallbackStart = String(schedule.startTime || "09:00").trim();
  const fallbackEnd = String(schedule.endTime || "10:30").trim();
  const weeks = Math.min(20, Math.max(1, Number(schedule.weeks || 12) || 12));

  const perDayMap = new Map<number, { startTime: string; endTime: string }>();
  if (Array.isArray(schedule.daySchedules)) {
    for (const slot of schedule.daySchedules) {
      const d = Number(slot?.dayOfWeek);
      const s = String(slot?.startTime || "").trim();
      const e = String(slot?.endTime || "").trim();
      if (d >= 0 && d <= 6 && s && e) {
        perDayMap.set(d, { startTime: s, endTime: e });
      }
    }
  }

  const days =
    perDayMap.size > 0
      ? Array.from(perDayMap.keys())
      : Array.isArray(schedule.daysOfWeek)
      ? schedule.daysOfWeek.map((d) => Number(d)).filter((d) => d >= 0 && d <= 6)
      : [];

  if (!startDateStr || days.length === 0) return occurrences;

  const anchor = new Date(`${startDateStr}T00:00:00`);
  if (Number.isNaN(anchor.getTime())) return occurrences;

  const daysSet = new Set(days);
  const totalDays = weeks * 7;

  for (let offset = 0; offset < totalDays; offset++) {
    const dayObj = new Date(anchor.getTime() + offset * 24 * 60 * 60 * 1000);
    const dow = dayObj.getDay();
    if (!daysSet.has(dow)) continue;

    const slotTimes = perDayMap.get(dow) || { startTime: fallbackStart, endTime: fallbackEnd };
    if (!slotTimes.startTime || !slotTimes.endTime) continue;

    const yyyy = dayObj.getFullYear();
    const mm = String(dayObj.getMonth() + 1).padStart(2, "0");
    const dd = String(dayObj.getDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;

    const startDt = new Date(`${dateStr}T${slotTimes.startTime}:00`);
    const endDt = new Date(`${dateStr}T${slotTimes.endTime}:00`);
    if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime()) || startDt >= endDt) {
      continue;
    }

    const dateOnly = new Date(`${dateStr}T00:00:00.000Z`);
    occurrences.push({ startDt, endDt, dateOnly });
  }

  return occurrences;
}

export async function createRoomAction(rawInput: RoomPayload) {
  try {
    const admin = await requireRole(["ADMIN"]);

    const roomNumber = String(rawInput?.roomNumber ?? "").trim();
    const rawCategory = String(rawInput?.category ?? "CLASSROOM").trim().toUpperCase();
    const category = ["CLASSROOM", "LAB", "SEMINAR"].includes(rawCategory) ? rawCategory : "CLASSROOM";
    const building = String(rawInput?.building ?? "").trim();
    const floor = String(rawInput?.floor ?? "").trim();
    const capacity = Number(rawInput?.capacity);
    const description = rawInput?.description ? String(rawInput.description).trim() : null;
    const features = normalizeFeatures(rawInput?.features);

    if (!roomNumber || !building || !floor || !Number.isFinite(capacity) || capacity <= 0) {
      return { error: "Please provide valid room number, building, floor, and positive capacity." };
    }

    const existing = await prisma.room.findUnique({ where: { roomNumber } });
    if (existing) {
      return { error: `Room "${roomNumber}" already exists.` };
    }

    const fixedSchedule = rawInput?.fixedSchedule;
    const occurrences =
      fixedSchedule?.enabled ? buildFixedOccurrences(fixedSchedule) : [];

    const semesterName = String(fixedSchedule?.semesterName || "").trim();
    const sectionNo = String(fixedSchedule?.sectionNo || "").trim();
    const requestedFacultyId = String(fixedSchedule?.facultyId || "").trim();

    let assignedUserId = admin.id;
    let facultyLabel = String(fixedSchedule?.facultyName || "").trim();

    if (requestedFacultyId) {
      const fac = await prisma.user.findUnique({
        where: { id: requestedFacultyId },
        select: { id: true, name: true },
      });
      if (fac) {
        assignedUserId = fac.id;
        facultyLabel = facultyLabel || fac.name;
      }
    }

    const groupId =
      occurrences.length > 0
        ? `FIX-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
        : null;
    const classLabel =
      String(fixedSchedule?.label || "").trim() || `Class Routine (Room ${roomNumber})`;

    const metaParts: string[] = [];
    if (semesterName) metaParts.push(`Semester: ${semesterName}`);
    if (sectionNo) metaParts.push(`Section: ${sectionNo}`);
    if (facultyLabel) metaParts.push(`Faculty: ${facultyLabel}`);

    const formattedPurpose = `[Fixed Class] ${classLabel}${
      metaParts.length > 0 ? ` [${metaParts.join(" | ")}]` : ""
    }`;

    let createdFixedCount = 0;

    const room = await prisma.$transaction(async (tx) => {
      const createdRoom = await tx.room.create({
        data: {
          roomNumber,
          category,
          building,
          floor,
          capacity: Math.floor(capacity),
          description,
          isArchived: false,
          features: features.length
            ? { create: features.map((name) => ({ name })) }
            : undefined,
        },
        include: { features: true },
      });

      if (occurrences.length > 0) {
        let baseCount = await tx.booking.count();
        const batchTag = crypto.randomBytes(2).toString("hex").toUpperCase();
        for (let i = 0; i < occurrences.length; i++) {
          const occ = occurrences[i];
          baseCount += 1;
          const bookingCode = `BK-${new Date().getFullYear()}-${String(baseCount).padStart(4, "0")}-${batchTag}${i + 1}`;
          await tx.booking.create({
            data: {
              bookingCode,
              userId: assignedUserId,
              roomId: createdRoom.id,
              bookingDate: occ.dateOnly,
              startTime: occ.startDt,
              endTime: occ.endDt,
              purpose: formattedPurpose,
              description:
                metaParts.length > 0
                  ? `${metaParts.join(" | ")} • Pre-configured fixed class slot`
                  : "Pre-configured fixed recurring class slot set during room creation",
              status: "APPROVED",
              recurringGroupId: groupId,
              statusHistory: {
                create: {
                  changedById: admin.id,
                  oldStatus: null,
                  newStatus: "APPROVED",
                  reason: "Fixed recurring class slot configured by Admin",
                },
              },
            },
          });
          createdFixedCount += 1;
        }
      }

      return createdRoom;
    });

    revalidatePath("/admin/rooms");
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/bookings");
    revalidatePath("/user/rooms");
    revalidatePath("/user/dashboard");

    return { success: true, room, fixedSlotsCreated: createdFixedCount };
  } catch (err: any) {
    return { error: err?.message || "Failed to create room." };
  }
}

export async function updateRoomAction(roomId: string, rawInput: RoomPayload) {
  try {
    await requireRole(["ADMIN"]);

    const id = String(roomId ?? "").trim();
    if (!id) return { error: "Room ID is required." };

    const roomNumber = String(rawInput?.roomNumber ?? "").trim();
    const rawCategory = String(rawInput?.category ?? "CLASSROOM").trim().toUpperCase();
    const category = ["CLASSROOM", "LAB", "SEMINAR"].includes(rawCategory) ? rawCategory : "CLASSROOM";
    const building = String(rawInput?.building ?? "").trim();
    const floor = String(rawInput?.floor ?? "").trim();
    const capacity = Number(rawInput?.capacity);
    const description = rawInput?.description ? String(rawInput.description).trim() : null;
    const features = normalizeFeatures(rawInput?.features);

    if (!roomNumber || !building || !floor || !Number.isFinite(capacity) || capacity <= 0) {
      return { error: "Please provide valid room number, building, floor, and positive capacity." };
    }

    const duplicate = await prisma.room.findFirst({
      where: {
        roomNumber,
        NOT: { id },
      },
    });
    if (duplicate) {
      return { error: `Another room already uses room number "${roomNumber}".` };
    }

    const room = await prisma.$transaction(async (tx) => {
      await tx.roomFeature.deleteMany({ where: { roomId: id } });
      return tx.room.update({
        where: { id },
        data: {
          roomNumber,
          category,
          building,
          floor,
          capacity: Math.floor(capacity),
          description,
          features: features.length
            ? { create: features.map((name) => ({ name })) }
            : undefined,
        },
        include: { features: true },
      });
    });

    revalidatePath("/admin/rooms");
    revalidatePath("/admin/dashboard");
    revalidatePath("/user/rooms");
    revalidatePath("/user/dashboard");

    return { success: true, room };
  } catch (err: any) {
    return { error: err?.message || "Failed to update room." };
  }
}

export async function deleteRoomAction(roomId: string) {
  try {
    await requireRole(["ADMIN"]);

    const id = String(roomId ?? "").trim();
    if (!id) return { error: "Room ID is required." };

    await prisma.$transaction(async (tx) => {
      const bookingIds = (
        await tx.booking.findMany({
          where: { roomId: id },
          select: { id: true },
        })
      ).map((b) => b.id);

      if (bookingIds.length > 0) {
        await tx.bookingStatusHistory.deleteMany({
          where: { bookingId: { in: bookingIds } },
        });
        await tx.booking.deleteMany({
          where: { roomId: id },
        });
      }

      await tx.roomFeature.deleteMany({ where: { roomId: id } });
      await tx.room.delete({ where: { id } });
    });

    revalidatePath("/admin/rooms");
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/bookings");
    revalidatePath("/user/rooms");
    revalidatePath("/user/dashboard");
    revalidatePath("/user/bookings");

    return { success: true, deleted: true };
  } catch (err: any) {
    return { error: err?.message || "Failed to delete room." };
  }
}