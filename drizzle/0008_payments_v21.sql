CREATE TABLE `payment_method_changes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`methodId` text NOT NULL,
	`adminId` integer,
	`adminEmail` text DEFAULT '' NOT NULL,
	`before` text,
	`after` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`adminId`) REFERENCES `admins`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `payment_submissions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`orderId` integer NOT NULL,
	`files` text NOT NULL,
	`txRef` text DEFAULT '' NOT NULL,
	`ip` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`reason` text,
	`adminNote` text DEFAULT '' NOT NULL,
	`adminId` integer,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`decidedAt` integer,
	FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`adminId`) REFERENCES `admins`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `payment_submissions_order_idx` ON `payment_submissions` (`orderId`);--> statement-breakpoint
ALTER TABLE `orders` ADD `paymentAdjustCents` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `paymentDetails` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `autoCancelAt` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `remindersSent` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `stockTaken` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Orders placed before v2.1 decremented counted stock at checkout (docs/10 V7); cancelling them must still restore it.
UPDATE `orders` SET `stockTaken` = 1 WHERE `status` <> 'CANCELLED';
