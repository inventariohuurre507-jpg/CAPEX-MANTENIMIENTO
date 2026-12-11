-- AlterTable
ALTER TABLE "capex_phases" ADD COLUMN     "subProjectId" TEXT;

-- CreateTable
CREATE TABLE "capex_sub_projects" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "capex_sub_projects_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "capex_sub_projects_projectId_idx" ON "capex_sub_projects"("projectId");

-- CreateIndex
CREATE INDEX "capex_phases_subProjectId_idx" ON "capex_phases"("subProjectId");

-- AddForeignKey
ALTER TABLE "capex_sub_projects" ADD CONSTRAINT "capex_sub_projects_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "capex_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capex_phases" ADD CONSTRAINT "capex_phases_subProjectId_fkey" FOREIGN KEY ("subProjectId") REFERENCES "capex_sub_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
