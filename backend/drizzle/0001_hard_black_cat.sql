CREATE TABLE `backlog_items` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`state` enum('planned','archived') NOT NULL DEFAULT 'planned',
	`assignee_id` bigint unsigned,
	`priority` enum('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
	`start_date` date,
	`due_date` date,
	`created_by` bigint unsigned NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `backlog_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `backlog_labels` (
	`backlog_item_id` bigint unsigned NOT NULL,
	`label_id` bigint unsigned NOT NULL,
	CONSTRAINT `backlog_labels_backlog_item_id_label_id_pk` PRIMARY KEY(`backlog_item_id`,`label_id`)
);
--> statement-breakpoint
CREATE TABLE `comments` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`task_id` bigint unsigned NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`body` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `subtasks` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`task_id` bigint unsigned,
	`backlog_item_id` bigint unsigned,
	`title` varchar(255) NOT NULL,
	`status` enum('pending','done') NOT NULL DEFAULT 'pending',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `subtasks_id` PRIMARY KEY(`id`)
);
