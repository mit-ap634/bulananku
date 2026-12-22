-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_IncomeItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" REAL NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL DEFAULT 'INCOME',
    "deductionType" TEXT NOT NULL DEFAULT 'FIXED',
    "percentageValue" REAL,
    CONSTRAINT "IncomeItem_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "MonthlyPeriod" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_IncomeItem" ("amount", "id", "periodId", "title", "type") SELECT "amount", "id", "periodId", "title", "type" FROM "IncomeItem";
DROP TABLE "IncomeItem";
ALTER TABLE "new_IncomeItem" RENAME TO "IncomeItem";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
