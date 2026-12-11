-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('CLOSED', 'ONGOING', 'UPCOMING');

-- CreateEnum
CREATE TYPE "CapexLedgerStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "ExpenseStatus" AS ENUM ('BUDGET', 'COMMITTED', 'EXECUTED');

-- CreateEnum
CREATE TYPE "PoStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "PaybackUnit" AS ENUM ('MONTHS', 'YEARS');

-- CreateTable
CREATE TABLE "capex_projects" (
    "id" TEXT NOT NULL,
    "capexCode" TEXT NOT NULL,
    "projectName" TEXT NOT NULL,
    "capexYear" INTEGER NOT NULL,
    "site" TEXT NOT NULL,
    "category" TEXT,
    "projectStatus" "ProjectStatus" NOT NULL DEFAULT 'UPCOMING',
    "startDate" TIMESTAMP(3),
    "comments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "capex_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capex_phases" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "capex_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capex_activities" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "phaseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "plannedStartWeek" INTEGER NOT NULL,
    "plannedDurationWeeks" INTEGER NOT NULL,
    "plannedProgress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "actualStartWeek" INTEGER,
    "actualDurationWeeks" INTEGER,
    "actualProgress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "capex_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_projects" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "projectName" TEXT NOT NULL,
    "site" TEXT,
    "year" INTEGER,
    "category" TEXT,
    "projectStatus" "ProjectStatus" NOT NULL DEFAULT 'UPCOMING',
    "comments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_activities" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "plannedStart" TIMESTAMP(3),
    "plannedEnd" TIMESTAMP(3),
    "actualStart" TIMESTAMP(3),
    "actualEnd" TIMESTAMP(3),
    "progress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_provider_costs" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "providerName" TEXT NOT NULL,
    "actualCost" DECIMAL(14,2) NOT NULL,
    "isForeignManufacture" BOOLEAN NOT NULL DEFAULT false,
    "localEquivalentCost" DECIMAL(14,2),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_provider_costs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_records" (
    "id" TEXT NOT NULL,
    "capexProjectId" TEXT,
    "maintenanceProjectId" TEXT,
    "estimatedSaving" DECIMAL(14,2),
    "actualSaving" DECIMAL(14,2),
    "paybackUnit" "PaybackUnit" NOT NULL DEFAULT 'MONTHS',
    "estimatedPaybackValue" DOUBLE PRECISION,
    "actualPaybackValue" DOUBLE PRECISION,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "financial_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capital_entries" (
    "id" TEXT NOT NULL,
    "capexProjectId" TEXT NOT NULL,
    "concept" TEXT NOT NULL,
    "provider" TEXT,
    "purchaseOrder" TEXT,
    "amountUsd" DECIMAL(14,2) NOT NULL,
    "expenseStatus" "ExpenseStatus" NOT NULL DEFAULT 'BUDGET',
    "ledgerStatus" "CapexLedgerStatus" NOT NULL DEFAULT 'OPEN',
    "poStatus" "PoStatus",
    "paymentDate" TIMESTAMP(3),
    "comments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "capital_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "capex_projects_capexCode_key" ON "capex_projects"("capexCode");

-- CreateIndex
CREATE INDEX "capex_phases_projectId_idx" ON "capex_phases"("projectId");

-- CreateIndex
CREATE INDEX "capex_activities_projectId_idx" ON "capex_activities"("projectId");

-- CreateIndex
CREATE INDEX "capex_activities_phaseId_idx" ON "capex_activities"("phaseId");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_projects_code_key" ON "maintenance_projects"("code");

-- CreateIndex
CREATE INDEX "maintenance_activities_projectId_idx" ON "maintenance_activities"("projectId");

-- CreateIndex
CREATE INDEX "maintenance_provider_costs_projectId_idx" ON "maintenance_provider_costs"("projectId");

-- CreateIndex
CREATE INDEX "financial_records_capexProjectId_idx" ON "financial_records"("capexProjectId");

-- CreateIndex
CREATE INDEX "financial_records_maintenanceProjectId_idx" ON "financial_records"("maintenanceProjectId");

-- CreateIndex
CREATE INDEX "capital_entries_capexProjectId_idx" ON "capital_entries"("capexProjectId");

-- AddForeignKey
ALTER TABLE "capex_phases" ADD CONSTRAINT "capex_phases_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "capex_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capex_activities" ADD CONSTRAINT "capex_activities_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "capex_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capex_activities" ADD CONSTRAINT "capex_activities_phaseId_fkey" FOREIGN KEY ("phaseId") REFERENCES "capex_phases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_activities" ADD CONSTRAINT "maintenance_activities_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "maintenance_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_provider_costs" ADD CONSTRAINT "maintenance_provider_costs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "maintenance_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_records" ADD CONSTRAINT "financial_records_capexProjectId_fkey" FOREIGN KEY ("capexProjectId") REFERENCES "capex_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_records" ADD CONSTRAINT "financial_records_maintenanceProjectId_fkey" FOREIGN KEY ("maintenanceProjectId") REFERENCES "maintenance_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capital_entries" ADD CONSTRAINT "capital_entries_capexProjectId_fkey" FOREIGN KEY ("capexProjectId") REFERENCES "capex_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
