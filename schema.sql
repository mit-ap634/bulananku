CREATE TABLE "MonthlyPeriod" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "monthYear" TEXT NOT NULL,
    "totalNetIncome" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "IncomeItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" REAL NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL DEFAULT 'INCOME',
    "deductionType" TEXT NOT NULL DEFAULT 'FIXED',
    "percentageValue" REAL,
    "targetIncomeId" TEXT,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "IncomeItem_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "MonthlyPeriod" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "BudgetAllocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "allocationType" TEXT NOT NULL,
    "percentageValue" REAL,
    "allocatedAmount" REAL NOT NULL DEFAULT 0,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "BudgetAllocation_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "MonthlyPeriod" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "InternalLoan" (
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

CREATE TABLE "LoanPaymentHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "loanId" TEXT NOT NULL,
    "installmentNumber" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "periodMonthYear" TEXT,
    "paidAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    CONSTRAINT "LoanPaymentHistory_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "InternalLoan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "MonthlyTodo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodId" TEXT NOT NULL,
    "taskName" TEXT NOT NULL,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "MonthlyTodo_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "MonthlyPeriod" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "TodoTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "MonthlyPeriod_monthYear_key" ON "MonthlyPeriod"("monthYear");
