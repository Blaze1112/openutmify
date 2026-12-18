-- AlterTable
ALTER TABLE "AdAccount" ADD COLUMN     "connectionId" TEXT,
ADD COLUMN     "currency" TEXT,
ADD COLUMN     "lastSyncAt" TIMESTAMP(3),
ADD COLUMN     "syncError" TEXT,
ADD COLUMN     "timezone" TEXT;

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "budgetType" TEXT,
ADD COLUMN     "effectiveStatus" TEXT,
ADD COLUMN     "objective" TEXT;

-- AlterTable
ALTER TABLE "AdSet" ADD COLUMN     "budgetType" TEXT,
ADD COLUMN     "effectiveStatus" TEXT;

-- AlterTable
ALTER TABLE "Ad" ADD COLUMN     "creativeId" TEXT,
ADD COLUMN     "effectiveStatus" TEXT,
ADD COLUMN     "previewUrl" TEXT,
ADD COLUMN     "thumbnailUrl" TEXT;

-- CreateTable
CREATE TABLE "MetaConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fbUserId" TEXT NOT NULL,
    "fbUserName" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "source" TEXT NOT NULL DEFAULT 'OAUTH',
    "invalidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MetaConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdMetric" (
    "id" TEXT NOT NULL,
    "adId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "spend" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdMetric_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MetaConnection_userId_idx" ON "MetaConnection"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MetaConnection_userId_fbUserId_key" ON "MetaConnection"("userId", "fbUserId");

-- CreateIndex
CREATE INDEX "AdMetric_date_idx" ON "AdMetric"("date");

-- CreateIndex
CREATE UNIQUE INDEX "AdMetric_adId_date_key" ON "AdMetric"("adId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "AdAccount_userId_platform_accountId_key" ON "AdAccount"("userId", "platform", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_adAccountId_externalId_key" ON "Campaign"("adAccountId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "AdSet_campaignId_externalId_key" ON "AdSet"("campaignId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Ad_adSetId_externalId_key" ON "Ad"("adSetId", "externalId");

-- CreateIndex
CREATE INDEX "Sale_adId_idx" ON "Sale"("adId");

-- AddForeignKey
ALTER TABLE "AdAccount" ADD CONSTRAINT "AdAccount_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "MetaConnection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_adId_fkey" FOREIGN KEY ("adId") REFERENCES "Ad"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MetaConnection" ADD CONSTRAINT "MetaConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdMetric" ADD CONSTRAINT "AdMetric_adId_fkey" FOREIGN KEY ("adId") REFERENCES "Ad"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- RLS nas novas tabelas (ver 20261218000100_enable_rls)
ALTER TABLE "MetaConnection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdMetric" ENABLE ROW LEVEL SECURITY;
