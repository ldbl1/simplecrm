-- AlterEnum
ALTER TYPE "InvoiceStatus" ADD VALUE 'PAID';

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "accountingEntry" TEXT,
ADD COLUMN     "paidAt" TIMESTAMP(3);
