import { z } from "zod";

export const createBookingSchema = z.object({
  roomId: z.string().cuid("Invalid room selection"),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid start time"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid end time"),
  purpose: z.string().min(3, "Booking reason is required").max(150),
  description: z.string().max(500).optional(),
});

export const adminDecisionSchema = z.object({
  bookingId: z.string().cuid(),
  action: z.enum(["REJECTED", "CANCELLED"]),
  reason: z.string().min(5, "A clear reason (at least 5 characters) is mandatory").max(400),
});