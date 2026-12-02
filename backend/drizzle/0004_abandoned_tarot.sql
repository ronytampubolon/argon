CREATE TABLE `invitation_projects` (
	`invitation_id` bigint unsigned NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	CONSTRAINT `invitation_projects_invitation_id_project_id_pk` PRIMARY KEY(`invitation_id`,`project_id`)
);
--> statement-breakpoint
ALTER TABLE `invitations` ADD `access_all` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace_members` ADD `access_all` boolean DEFAULT true NOT NULL;