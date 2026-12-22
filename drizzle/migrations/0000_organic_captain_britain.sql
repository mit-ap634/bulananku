CREATE TABLE `BudgetAllocation` (
	`id` text PRIMARY KEY NOT NULL,
	`periodId` text NOT NULL,
	`title` text NOT NULL,
	`group` text NOT NULL,
	`allocationType` text NOT NULL,
	`percentageValue` real,
	`allocatedAmount` real DEFAULT 0 NOT NULL,
	FOREIGN KEY (`periodId`) REFERENCES `MonthlyPeriod`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `IncomeItem` (
	`id` text PRIMARY KEY NOT NULL,
	`periodId` text NOT NULL,
	`title` text NOT NULL,
	`amount` real DEFAULT 0 NOT NULL,
	`type` text DEFAULT 'INCOME' NOT NULL,
	`deductionType` text DEFAULT 'FIXED' NOT NULL,
	`percentageValue` real,
	`targetIncomeId` text,
	FOREIGN KEY (`periodId`) REFERENCES `MonthlyPeriod`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `InternalLoan` (
	`id` text PRIMARY KEY NOT NULL,
	`sourceName` text NOT NULL,
	`itemName` text NOT NULL,
	`totalAmount` real NOT NULL,
	`termMonths` integer NOT NULL,
	`paidMonths` integer DEFAULT 0 NOT NULL,
	`monthlyInstallment` real NOT NULL,
	`status` text DEFAULT 'BELUM_LUNAS' NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `MonthlyPeriod` (
	`id` text PRIMARY KEY NOT NULL,
	`monthYear` text NOT NULL,
	`totalNetIncome` real DEFAULT 0 NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `MonthlyPeriod_monthYear_unique` ON `MonthlyPeriod` (`monthYear`);--> statement-breakpoint
CREATE TABLE `MonthlyTodo` (
	`id` text PRIMARY KEY NOT NULL,
	`periodId` text NOT NULL,
	`taskName` text NOT NULL,
	`isDone` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`periodId`) REFERENCES `MonthlyPeriod`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `TodoTemplate` (
	`id` text PRIMARY KEY NOT NULL,
	`taskName` text NOT NULL,
	`isActive` integer DEFAULT true NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL
);
