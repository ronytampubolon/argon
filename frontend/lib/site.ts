// Public origin for canonical URLs, sitemap and structured data. Set NEXT_PUBLIC_SITE_URL in production.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "argon";
export const SITE_JARGON = "Workspace for productivity";
export const SITE_TITLE = "argon: project management that shows where every task stands";
export const SITE_DESCRIPTION =
  "argon is a project management tool for productivity team. Track tasks on a board, plan in a backlog, write docs next to the work, and invite people to only the projects they need.";
