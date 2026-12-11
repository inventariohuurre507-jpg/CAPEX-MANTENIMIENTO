-- CreateTable
CREATE TABLE "investment_proposals" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "justification" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "investment_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investment_proposal_images" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "originalName" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "investment_proposal_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "investment_proposals_projectId_idx" ON "investment_proposals"("projectId");

-- CreateIndex
CREATE INDEX "investment_proposal_images_proposalId_idx" ON "investment_proposal_images"("proposalId");

-- AddForeignKey
ALTER TABLE "investment_proposals" ADD CONSTRAINT "investment_proposals_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "maintenance_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investment_proposal_images" ADD CONSTRAINT "investment_proposal_images_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "investment_proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
