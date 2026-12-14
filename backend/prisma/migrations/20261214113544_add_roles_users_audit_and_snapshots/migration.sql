-- AlterTable
ALTER TABLE "AddressType" ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "AppSettings" ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "ClientAddress" ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "ClientContact" ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "ContactType" ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "clientEmailSnapshot" TEXT,
ADD COLUMN     "clientNameSnapshot" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "clientPhoneSnapshot" TEXT,
ADD COLUMN     "clientTaxIdSnapshot" TEXT,
ADD COLUMN     "companyAddressSnapshot" TEXT,
ADD COLUMN     "companyEmailSnapshot" TEXT,
ADD COLUMN     "companyLegalInfoSnapshot" TEXT,
ADD COLUMN     "companyNameSnapshot" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "companyPhoneSnapshot" TEXT,
ADD COLUMN     "companyTaxIdSnapshot" TEXT,
ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- AlterTable
ALTER TABLE "Quote" ADD COLUMN     "clientEmailSnapshot" TEXT,
ADD COLUMN     "clientNameSnapshot" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "clientPhoneSnapshot" TEXT,
ADD COLUMN     "clientTaxIdSnapshot" TEXT,
ADD COLUMN     "companyAddressSnapshot" TEXT,
ADD COLUMN     "companyEmailSnapshot" TEXT,
ADD COLUMN     "companyLegalInfoSnapshot" TEXT,
ADD COLUMN     "companyNameSnapshot" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "companyPhoneSnapshot" TEXT,
ADD COLUMN     "companyTaxIdSnapshot" TEXT,
ADD COLUMN     "createdByEmail" TEXT,
ADD COLUMN     "updatedByEmail" TEXT;

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystemAdmin" BOOLEAN NOT NULL DEFAULT false,
    "isSystemOperator" BOOLEAN NOT NULL DEFAULT false,
    "permissions" JSONB NOT NULL,
    "createdByEmail" TEXT,
    "updatedByEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "roleId" TEXT NOT NULL,
    "createdByEmail" TEXT,
    "updatedByEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
