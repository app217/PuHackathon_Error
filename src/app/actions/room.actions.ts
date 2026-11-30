"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export interface RoomPayload {
  roomNumber: string;
  building: string;
  floor: string;
  capacity: number | string;
  description?: string;
  features?: string[];
}

function normalizeFeatures(features?: string[]): string[] {
  if (!Array.isArray(features)) return [];
  const cleaned = features
    .map((f) => String(f ?? "").trim())
    .filter(Boolean);
  return Array.from(new Set(cleaned));
}

export async function createRoomAction(rawInput: RoomPayload) {
  try {
    await requireRole(["ADMIN"]);

    const roomNumber = String(rawInput?.roomNumber ?? "").trim();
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

    const room = await prisma.room.create({
      data: {
        roomNumber,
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

    revalidatePath("/admin/rooms");
    revalidatePath("/admin/dashboard");
    revalidatePath("/user/rooms");
    revalidatePath("/user/dashboard");

    return { success: true, room };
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

    const bookingCount = await prisma.booking.count({ where: { roomId: id } });

    if (bookingCount > 0) {
      await prisma.room.update({
        where: { id },
        data: { isArchived: true },
      });
    } else {
      await prisma.room.delete({ where: { id } });
    }

    revalidatePath("/admin/rooms");
    revalidatePath("/admin/dashboard");
    revalidatePath("/user/rooms");
    revalidatePath("/user/dashboard");

    return { success: true };
  } catch (err: any) {
    return { error: err?.message || "Failed to delete room." };
  }
}