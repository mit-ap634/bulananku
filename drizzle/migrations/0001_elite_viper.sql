CREATE TABLE `LoanPaymentHistory` (
	`id` text PRIMARY KEY NOT NULL,
	`loanId` text NOT NULL,
	`installmentNumber` integer NOT NULL,
	`amount` real NOT NULL,
	`periodMonthYear` text,
	`paidAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`note` text,
	FOREIGN KEY (`loanId`) REFERENCES `InternalLoan`(`id`) ON UPDATE no action ON DELETE cascade
);
