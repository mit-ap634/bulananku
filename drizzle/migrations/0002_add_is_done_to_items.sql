-- Add isDone column to IncomeItem and BudgetAllocation
ALTER TABLE `IncomeItem` ADD `isDone` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `BudgetAllocation` ADD `isDone` integer DEFAULT 0 NOT NULL;
