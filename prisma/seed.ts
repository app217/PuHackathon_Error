import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await argon2.hash("UniAdmin@2026");

  // 1. Create Admin, Faculty, and Students
  const admin = await prisma.user.upsert({
    where: { email: "admin@university.edu" },
    update: {},
    create: {
      fullName: "Dr. Sarah Jenkins",
      department: "Facilities & Registrar Office",
      email: "admin@university.edu",
      passwordHash,
      role: "ADMIN",
    },
  });

  const faculty = await prisma.user.upsert({
    where: { email: "alan.turing@university.edu" },
    update: {},
    create: {
      fullName: "Prof. Alan Turing",
      department: "Computer Science",
      email: "alan.turing@university.edu",
      passwordHash,
      role: "FACULTY",
    },
  });

  const student1 = await prisma.user.upsert({
    where: { email: "alice@student.university.edu" },
    update: {},
    create: {
      studentId: "STU-2026-101",
      fullName: "Alice Rahman",
      department: "Computer Science",
      email: "alice@student.university.edu",
      passwordHash,
      role: "STUDENT",
    },
  });

  const student2 = await prisma.user.upsert({
    where: { email: "bob@student.university.edu" },
    update: {},
    create: {
      studentId: "STU-2026-102",
      fullName: "Bob Chowdhury",
      department: "Electrical Engineering",
      email: "bob@student.university.edu",
      passwordHash,
      role: "STUDENT",
    },
  });

  // 2. Create University Rooms
  const roomsData = [
    {
      roomNumber: "301",
      building: "Academic Building A",
      floor: "3rd Floor",
      capacity: 60,
      description: "Primary lecture theater with dual projection and acoustic paneling.",
      features: ["AC", "Projector", "Smart Board", "Multimedia System", "Whiteboard"],
    },
    {
      roomNumber: "402-LAB",
      building: "Engineering Complex",
      floor: "4th Floor",
      capacity: 40,
      description: "High-performance computing and AI research laboratory.",
      features: ["AC", "Computer Lab", "Projector", "Whiteboard"],
    },
    {
      roomNumber: "105",
      building: "Science Annex",
      floor: "1st Floor",
      capacity: 30,
      description: "Wet physics and electronics instrumentation lab.",
      features: ["Non-AC", "Laboratory", "Whiteboard"],
    },
  ];

  for (const r of roomsData) {
    await prisma.room.upsert({
      where: { roomNumber: r.roomNumber },
      update: {},
      create: {
        roomNumber: r.roomNumber,
        building: r.building,
        floor: r.floor,
        capacity: r.capacity,
        description: r.description,
        features: {
          create: r.features.map((name) => ({ name })),
        },
      },
    });
  }

  console.log("Seeded Admin, Faculty, Students, and Rooms successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });