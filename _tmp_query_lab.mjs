import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const p = await prisma.capexProject.findFirst({
  where: { projectName: { contains: "Lab", mode: "insensitive" } },
  include: { phases: { orderBy: { order: "asc" }, include: { activities: true } }, subProjects: true },
});
console.log(JSON.stringify(p, null, 2));
await prisma.$disconnect();
