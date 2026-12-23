require("dotenv").config();
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const roles = ["ADMIN", "PROVIDER", "CUSTOMER"];

  for (const name of roles) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // Seed default Admin account (idempotent!)
  const adminRole = await prisma.role.findUnique({ where: { name: "ADMIN" } });
  const adminEmail = (process.env.ADMIN_EMAIL || "systemsmartbooking@gmail.com").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: process.env.ADMIN_PASSWORD ? { passwordHash } : {},
    create: {
      name: "System Admin",
      email: adminEmail,
      passwordHash,
      roleId: adminRole.id,
    },
  });

  console.log("Seeded roles:", roles);
  console.log("Seeded admin:", adminEmail);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });