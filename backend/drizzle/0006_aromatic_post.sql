ALTER TABLE `workspaces` ADD `description` text;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `size` enum('1-10','10-100','100+');--> statement-breakpoint
ALTER TABLE `workspaces` ADD `type` enum('crm','productivity','finance','ai_automation');