# University Room Booking System

A full-stack role-based room and class booking web application built with **Next.js**, **Prisma**, and **Neon PostgreSQL**, designed for university room scheduling, conflict prevention, role-based access, and administrative management.

## Tech Stack

- **Framework:** Next.js (15.2.6) with React (19) & TypeScript
- **Database & ORM:** Neon PostgreSQL + Prisma ORM (5.22.0)
- **Authentication:** NextAuth (`5.0.0-beta.25`)
- **Styling & UI:** Tailwind CSS, Lucide React, Recharts, Sonner

## Core Features

- **Room Search & Slot Availability:** Browse rooms, inspect available time slots, and view room details/features.
- **Booking Requests & Lifecycle:** Submit room booking requests, view booking status in **My Bookings**, and cancel bookings when needed.
- **Overlap Prevention:** Blocks conflicting room bookings for overlapping dates and time slots.
- **Admin Approval Workflow:** Review and approve or manage pending booking requests from the admin panel.

## Security Features

1. **Rate Limiting (`checkRateLimit`):** Limits repeated requests per key within a time window (default: 20 requests per 60 seconds) to help mitigate brute-force attempts, OTP abuse, and request spikes.
2. **Argon2 Password Hashing & Strength Validation:** Hashes user passwords using **Argon2** and enforces password strength validation.
3. **Role-Based Access Control (RBAC):** Enforces access rules across **Admin**, **Staff**, **Student**, and **Faculty** roles for protected routes and actions.
4. **Admin Email Change OTP Verification:** Requires **Email OTP** verification before updating an admin's login email.
5. **Safe Data Layer:** Uses **Prisma ORM** with parameterized queries and environment-based secrets and database connection strings.

## Bonus / Extension Features

- **Recurring Class Booking & Batch Processing:** Supports semester recurring schedules (`isSemesterRecurring`) and fixed recurring slots with Prisma `createMany` batch operations in `room.actions.ts` to avoid transaction timeouts.
- **Faculty Single-Session Instant Approval:** Streamlined single-session booking approval flow for faculty members.
- **Room Features & Admin Edit Modals:** Supports custom room `features` arrays along with edit modals for rooms and faculty accounts.
- **Dedicated Dashboards & Notifications:** Separate dashboards and notification centers for users (`/user/dashboard`, `/user/notifications`) and admins (`/admin/dashboard`, `/admin/notifications`).
- **Admin Management & Account Setup:** Dedicated sections for rooms, bookings, faculty, staff, students, and admin profile (`/admin/*`), plus `/setup-account`.

## Live Demo & Test Credentials

- **Application URL:** https://pu-hackathon-error-3435.vercel.app/admin/login

### User / Faculty Demo Account
- **Email:** `251045038@student.presidency.edu.bd`
- **Password:** `UniAdmin@2026`
- **Purpose:** Test user/faculty authentication, room search, time-slot checks, booking requests, overlap blocking, **My Bookings**, and user notifications.

### Admin Demo Account
- **Email:** `admin@university.edu`
- **Password:** `Deq,84Nvq^#b`
- **Purpose:** Test admin login, booking approvals, room and role management (`/admin/*`), admin notifications, and admin settings (including Email OTP verification).

## How to Clone and Run from GitHub

1. **Clone the repository and enter the project folder:**
   ```bash
   git clone <YOUR_GITHUB_REPOSITORY_URL>
   cd <YOUR_PROJECT_FOLDER_NAME>
