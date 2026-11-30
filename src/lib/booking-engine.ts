export type RoomColorStatus = "WHITE" | "GREEN" | "YELLOW" | "RED";

export interface BookingLike {
  id: string;
  roomId?: string;
  bookingDate: Date | string;
  startTime: Date | string;
  endTime: Date | string;
  status: string;
  createdAt: Date | string;
}

export interface RoomSlotStatusResult {
  color: RoomColorStatus;
  label: string;
  pendingCount: number;
  approvedCount: number;
  overlappingBookings: BookingLike[];
}

export interface QueueDetailsResult {
  serialNumber: number | null;
  aheadCount: number;
  totalInQueue: number;
}

function toMs(val: Date | string): number {
  return typeof val === "string" ? new Date(val).getTime() : val.getTime();
}

export function isTimeOverlap(
  startA: Date | string,
  endA: Date | string,
  startB: Date | string,
  endB: Date | string,
  bufferMinutes = 0
): boolean {
  const aStart = toMs(startA);
  const aEnd = toMs(endA);
  const bStart = toMs(startB);
  const bEnd = toMs(endB);

  if (Number.isNaN(aStart) || Number.isNaN(aEnd) || Number.isNaN(bStart) || Number.isNaN(bEnd)) {
    return false;
  }

  const padMs = Math.max(0, bufferMinutes) * 60 * 1000;
  return aStart < bEnd + padMs && aEnd > bStart - padMs;
}

export function getRoomSlotStatus(
  bookings: BookingLike[],
  slotStart: Date | string,
  slotEnd: Date | string,
  bufferMinutes = 15
): RoomSlotStatusResult {
  const overlapping = bookings.filter((b) => {
    if (b.status !== "PENDING" && b.status !== "APPROVED") return false;
    const effectiveBuffer = b.status === "APPROVED" ? bufferMinutes : 0;
    return isTimeOverlap(slotStart, slotEnd, b.startTime, b.endTime, effectiveBuffer);
  });

  const approvedCount = overlapping.filter((b) => b.status === "APPROVED").length;
  const pendingCount = overlapping.filter((b) => b.status === "PENDING").length;

  if (approvedCount > 0) {
    return {
      color: "RED",
      label: "Approved / Booked",
      pendingCount,
      approvedCount,
      overlappingBookings: overlapping,
    };
  }

  if (pendingCount > 1) {
    return {
      color: "YELLOW",
      label: `${pendingCount} in Queue`,
      pendingCount,
      approvedCount,
      overlappingBookings: overlapping,
    };
  }

  if (pendingCount === 1) {
    return {
      color: "GREEN",
      label: "1 Pending Request",
      pendingCount,
      approvedCount,
      overlappingBookings: overlapping,
    };
  }

  return {
    color: "WHITE",
    label: "Available",
    pendingCount: 0,
    approvedCount: 0,
    overlappingBookings: [],
  };
}

export function computeQueueDetails(
  targetBooking: BookingLike,
  allBookings: BookingLike[]
): QueueDetailsResult {
  if (targetBooking.status !== "PENDING") {
    return { serialNumber: null, aheadCount: 0, totalInQueue: 0 };
  }

  const queuePeers = allBookings
    .filter((b) => {
      if (b.status !== "PENDING") return false;
      if (targetBooking.roomId && b.roomId && b.roomId !== targetBooking.roomId) return false;
      return isTimeOverlap(
        targetBooking.startTime,
        targetBooking.endTime,
        b.startTime,
        b.endTime,
        0
      );
    })
    .sort((a, b) => toMs(a.createdAt) - toMs(b.createdAt) || String(a.id).localeCompare(String(b.id)));

  const index = queuePeers.findIndex((b) => b.id === targetBooking.id);
  const serialNumber = index >= 0 ? index + 1 : queuePeers.length + 1;

  return {
    serialNumber,
    aheadCount: Math.max(0, serialNumber - 1),
    totalInQueue: Math.max(1, queuePeers.length),
  };
}

export const isOverlapping = isTimeOverlap;