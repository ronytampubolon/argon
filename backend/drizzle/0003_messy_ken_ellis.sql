ALTER TABLE `tasks` ADD `position` double DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE `tasks` SET `position` = `id` * 1000;
