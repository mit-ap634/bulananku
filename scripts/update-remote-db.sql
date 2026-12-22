-- update-remote-db.sql
-- 1. Create LoanPaymentHistory table if not exists
CREATE TABLE IF NOT EXISTS `LoanPaymentHistory` (
	`id` text PRIMARY KEY NOT NULL,
	`loanId` text NOT NULL,
	`installmentNumber` integer NOT NULL,
	`amount` real NOT NULL,
	`periodMonthYear` text,
	`paidAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`note` text,
	FOREIGN KEY (`loanId`) REFERENCES `InternalLoan`(`id`) ON UPDATE no action ON DELETE cascade
);

-- 2. Add isDone columns to IncomeItem and BudgetAllocation
ALTER TABLE `IncomeItem` ADD COLUMN `isDone` integer NOT NULL DEFAULT 0;
ALTER TABLE `BudgetAllocation` ADD COLUMN `isDone` integer NOT NULL DEFAULT 0;

-- 3. Backfill LoanPaymentHistory for existing LUNAS loans without payment history
INSERT INTO LoanPaymentHistory (id, loanId, installmentNumber, amount, periodMonthYear, paidAt, note)
SELECT
  lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) AS id,
  il.id                          AS loanId,
  1                              AS installmentNumber,
  il.totalAmount                 AS amount,
  NULL                           AS periodMonthYear,
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now') AS paidAt,
  'Backfill: lunas (no payment history)'  AS note
FROM InternalLoan il
WHERE il.status = 'LUNAS'
  AND NOT EXISTS (
    SELECT 1 FROM LoanPaymentHistory lph WHERE lph.loanId = il.id
  );
