-- AlterTable
ALTER TABLE "AppSettings" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'es',
ADD COLUMN     "theme" TEXT NOT NULL DEFAULT 'dark';
