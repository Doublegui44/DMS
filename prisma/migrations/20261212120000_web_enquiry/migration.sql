-- CreateEnum
CREATE TYPE "WebEnquiryKind" AS ENUM ('INFORMATION', 'TEST_DRIVE', 'CALLBACK', 'SELL_MY_CAR');

-- CreateEnum
CREATE TYPE "WebEnquiryPlan" AS ENUM ('SELL_ONLY', 'REPLACE_USED', 'REPLACE_NEW');

-- CreateTable
CREATE TABLE "web_enquiry" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "vehicleId" TEXT,
    "ownVehicleId" TEXT,
    "kind" "WebEnquiryKind" NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "message" TEXT,
    "consentEmail" BOOLEAN NOT NULL DEFAULT false,
    "consentSms" BOOLEAN NOT NULL DEFAULT false,
    "consentPhone" BOOLEAN NOT NULL DEFAULT false,
    "newCustomer" BOOLEAN NOT NULL DEFAULT false,
    "plan" "WebEnquiryPlan",
    "carMake" TEXT,
    "carModel" TEXT,
    "carVersion" TEXT,
    "carFirstRegistration" DATE,
    "carMileage" INTEGER,
    "carFuel" "FuelType",
    "carRegistration" TEXT,
    "carVin" TEXT,
    "estimateCents" INTEGER,
    "estimateLowCents" INTEGER,
    "estimateHighCents" INTEGER,
    "receivedOn" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "web_enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "web_enquiry_number_key" ON "web_enquiry"("number");

-- CreateIndex
CREATE INDEX "web_enquiry_leadId_idx" ON "web_enquiry"("leadId");

-- CreateIndex
CREATE INDEX "web_enquiry_vehicleId_idx" ON "web_enquiry"("vehicleId");

-- CreateIndex
CREATE INDEX "web_enquiry_siteId_receivedOn_idx" ON "web_enquiry"("siteId", "receivedOn");

-- AddForeignKey
ALTER TABLE "web_enquiry" ADD CONSTRAINT "web_enquiry_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_enquiry" ADD CONSTRAINT "web_enquiry_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "lead"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_enquiry" ADD CONSTRAINT "web_enquiry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_enquiry" ADD CONSTRAINT "web_enquiry_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_enquiry" ADD CONSTRAINT "web_enquiry_ownVehicleId_fkey" FOREIGN KEY ("ownVehicleId") REFERENCES "vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

