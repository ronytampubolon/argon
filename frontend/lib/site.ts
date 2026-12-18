// Public origin for canonical URLs, sitemap and structured data. Set NEXT_PUBLIC_SITE_URL in production.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "Argon";
export const SITE_JARGON = "Workspace for productivity";
export const SITE_TITLE = "Argon: Project Management that Shows Where Every Task Stands";
export const SITE_DESCRIPTION =
  "A management tool for productivity allows you to track tasks, plan backlog, write wiki next to the work, and invite people to Workspace";
