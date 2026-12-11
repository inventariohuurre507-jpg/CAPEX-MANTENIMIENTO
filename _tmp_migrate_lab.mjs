import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const projectId = "cmu31hx6x004zdfzc3e1s78eq";

const groups = [
  { name: "AHIR SCIENTIFIC", order: 0, dividerId: "cmu31hx80005ddfzcgsotprcc",
    phaseIds: ["cmu31hx84005fdfzcqyhdq5rm","cmu31hx8g005jdfzc3iucf6pg","cmu31hx8x005odfzcks5jpudx","cmu31hx99005rdfzc5v7wdqdb"] },
  { name: "THERMTEST INSTRUMENTS", order: 1, dividerId: "cmu31hx9k005udfzc766zgxrz",
    phaseIds: ["cmu31hx9p005wdfzc5fsmtupw","cmu31hxa20060dfzcye86c01s","cmu31hxae0064dfzcyi1utpgi","cmu31hxaq0067dfzcdakzc2g8","cmu31hxb3006adfzc5sh0opeh"] },
  { name: "TESTRONIX INSTRUMENTS", order: 2, dividerId: "cmu31hxbh006ddfzcy46jrzs8",
    phaseIds: ["cmu31hxbp006fdfzc4tfyln0r","cmu31hxc4006jdfzcivs09nos","cmu31hxck006odfzcjxujww9a","cmu31hxcw006rdfzc0caexvvi","cmu31hxd9006udfzcczly5u1h"] },
];

for (const g of groups) {
  const sp = await prisma.capexSubProject.create({
    data: { projectId, name: g.name, order: g.order },
  });
  await prisma.capexPhase.updateMany({
    where: { id: { in: g.phaseIds } },
    data: { subProjectId: sp.id },
  });
  await prisma.capexPhase.delete({ where: { id: g.dividerId } });
  console.log("done:", g.name, "->", sp.id);
}

await prisma.$disconnect();
