/*
  Warnings:

  - You are about to drop the column `sourceAllocationId` on the `InternalLoan` table. All the data in the column will be lost.
  - Added the required column `sourceName` to the `InternalLoan` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_InternalLoan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceName" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "totalAmount" REAL NOT NULL,
    "termMonths" INTEGER NOT NULL,
    "paidMonths" INTEGER NOT NULL DEFAULT 0,
    "monthlyInstallment" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'BELUM_LUNAS',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_InternalLoan" ("createdAt", "id", "itemName", "monthlyInstallment", "paidMonths", "status", "termMonths", "totalAmount") SELECT "createdAt", "id", "itemName", "monthlyInstallment", "paidMonths", "status", "termMonths", "totalAmount" FROM "InternalLoan";
DROP TABLE "InternalLoan";
ALTER TABLE "new_InternalLoan" RENAME TO "InternalLoan";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
