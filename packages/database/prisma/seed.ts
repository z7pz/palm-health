import { PrismaClient, Role, TreeStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Karbala city center, used as the anchor for the sample orchard.
const KARBALA_LAT = 32.6160;
const KARBALA_LON = 44.0244;

// Five trees scattered around the orchard center by ~10–40 meters.
const SAMPLE_TREES = [
  { treeNumber: "A-001", dLat: 0.00010, dLon: 0.00012, variety: "Khastawi", status: TreeStatus.HEALTHY },
  { treeNumber: "A-002", dLat: 0.00022, dLon: -0.00008, variety: "Zahdi", status: TreeStatus.HEALTHY },
  { treeNumber: "A-003", dLat: -0.00015, dLon: 0.00020, variety: "Barhi", status: TreeStatus.INFECTED },
  { treeNumber: "A-004", dLat: 0.00030, dLon: 0.00030, variety: "Khastawi", status: TreeStatus.HEALTHY },
  { treeNumber: "A-005", dLat: -0.00025, dLon: -0.00018, variety: "Maktoom", status: TreeStatus.UNDER_TREATMENT },
];

async function main() {
  console.log("seeding database…");

  const [adminPwd, engineerPwd, ownerPwd] = await Promise.all([
    bcrypt.hash("admin123", 10),
    bcrypt.hash("eng123", 10),
    bcrypt.hash("owner123", 10),
  ]);

  const admin = await prisma.user.upsert({
    where: { email: "admin@palm.iq" },
    update: {},
    create: {
      email: "admin@palm.iq",
      name: "System Admin",
      role: Role.ADMIN,
      password: adminPwd,
    },
  });

  const engineer = await prisma.user.upsert({
    where: { email: "engineer@palm.iq" },
    update: {},
    create: {
      email: "engineer@palm.iq",
      name: "Agricultural Engineer",
      role: Role.ENGINEER,
      password: engineerPwd,
    },
  });

  const owner = await prisma.user.upsert({
    where: { email: "owner@palm.iq" },
    update: {},
    create: {
      email: "owner@palm.iq",
      name: "Orchard Owner",
      role: Role.OWNER,
      password: ownerPwd,
    },
  });

  // Orchard "بستان النور" in Karbala. Idempotent via name+ownerId lookup.
  let orchard = await prisma.orchard.findFirst({
    where: { name: "بستان النور", ownerId: owner.id },
  });
  if (!orchard) {
    orchard = await prisma.orchard.create({
      data: {
        name: "بستان النور",
        location: "كربلاء",
        latitude: KARBALA_LAT,
        longitude: KARBALA_LON,
        totalArea: 25.0,
        ownerId: owner.id,
      },
    });
  }

  for (const t of SAMPLE_TREES) {
    await prisma.tree.upsert({
      where: {
        orchardId_treeNumber: {
          orchardId: orchard.id,
          treeNumber: t.treeNumber,
        },
      },
      update: {},
      create: {
        treeNumber: t.treeNumber,
        orchardId: orchard.id,
        latitude: KARBALA_LAT + t.dLat,
        longitude: KARBALA_LON + t.dLon,
        variety: t.variety,
        plantingDate: new Date("2018-03-15"),
        status: t.status,
      },
    });
  }

  console.log("seed complete:");
  console.log({
    users: { admin: admin.email, engineer: engineer.email, owner: owner.email },
    orchard: { id: orchard.id, name: orchard.name },
    trees: SAMPLE_TREES.length,
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
