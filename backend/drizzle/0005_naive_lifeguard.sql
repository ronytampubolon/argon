ALTER TABLE `projects` ADD `key` varchar(10);--> statement-breakpoint
ALTER TABLE `projects` ADD CONSTRAINT `projects_workspace_id_key_unique` UNIQUE(`workspace_id`,`key`);