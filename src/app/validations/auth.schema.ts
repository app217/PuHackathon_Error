import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Invalid university email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = z
  .object({
    role: z.enum(["STUDENT", "FACULTY"]),
    studentId: z.string().optional(),
    fullName: z.string().min(2, "Full name is required").max(100),
    department: z.string().min(2, "Department is required"),
    email: z.string().email("Valid email address is required"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Must include at least one uppercase letter")
      .regex(/[0-9]/, "Must include at least one number"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine(
    (data) => (data.role === "STUDENT" ? !!data.studentId && data.studentId.trim().length >= 4 : true),
    {
      message: "Student ID is required for student registration",
      path: ["studentId"],
    }
  );