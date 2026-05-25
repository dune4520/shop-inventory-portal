import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();
import "dotenv/config";

import { PrismaClient, UserRole } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set before running prisma/seed.ts");
}

const adapter = new PrismaPg({
  connectionString: databaseUrl
});
const prisma = new PrismaClient({ adapter });

type SeedUser = {
  email: string;
  name: string;
  password: string;
  role: UserRole;
};

const seedUsers: SeedUser[] = [
  {
    email: "owner@yourshop.com",
    name: "Master Owner",
    password: process.env.SEED_OWNER_PASSWORD ?? "ChangeMeOwner123!",
    role: UserRole.OWNER
  },
  {
    email: "manager@yourshop.com",
    name: "Production Manager",
    password: process.env.SEED_MANAGER_PASSWORD ?? "ChangeMeManager123!",
    role: UserRole.PRODUCTION_MANAGER
  },
  {
    email: "parts@yourshop.com",
    name: "Parts Manager",
    password: process.env.SEED_PARTS_MANAGER_PASSWORD ?? "ChangeMeParts123!",
    role: UserRole.PARTS_MANAGER
  },
  {
    email: "tech@yourshop.com",
    name: "Technician",
    password: process.env.SEED_TECH_PASSWORD ?? "ChangeMeTech123!",
    role: UserRole.TECHNICIAN
  },
  {
    email: "estimator@yourshop.com",
    name: "Estimator",
    password: process.env.SEED_ESTIMATOR_PASSWORD ?? "ChangeMeEstimator123!",
    role: UserRole.ESTIMATOR
  }
];

async function main() {
  for (const user of seedUsers) {
    const passwordHash = await bcrypt.hash(user.password, 12);

    await prisma.user.upsert({
      where: { email: user.email },
      create: {
        email: user.email,
        name: user.name,
        passwordHash,
        role: user.role
      },
      update: {
        name: user.name,
        passwordHash,
        role: user.role,
        isActive: true
      }
    });
  }

  await prisma.inventory.upsert({
    where: { partNumber: "EV-CLIP-001" },
    create: {
      partNumber: "EV-CLIP-001",
      description: "Sample EV bumper retaining clip",
      manufacturer: "Generic",
      category: "Fasteners",
      binLocation: "A1",
      quantityOnHand: 25,
      reorderPoint: 10,
      costPrice: "1.25",
      cccListPrice: "4.75"
    },
    update: {}
  });

  console.log(`Seeded ${seedUsers.length} users and sample inventory.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
