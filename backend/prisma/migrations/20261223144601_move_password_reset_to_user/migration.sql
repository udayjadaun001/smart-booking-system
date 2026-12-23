/*
  Warnings:

  - You are about to drop the column `reset_token_expires_at` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the column `reset_token_hash` on the `bookings` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "bookings" DROP COLUMN "reset_token_expires_at",
DROP COLUMN "reset_token_hash";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "reset_token_expires_at" TIMESTAMP(3),
ADD COLUMN     "reset_token_hash" TEXT;
