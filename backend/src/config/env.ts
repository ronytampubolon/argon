import { z } from 'zod'

// Fail fast on startup if config is missing.
export const env = z
  .object({
    PORT: z.coerce.number().default(3001),
    DATABASE_URL: z.string().min(1),
    CLERK_SECRET_KEY: z.string().min(1),
    CORS_ORIGIN: z.string().default('http://localhost:3000'),
    RESEND_API_KEY: z.string().optional(),
    MAIL_FROM: z.string().optional(),
    APP_URL: z.string().default('http://localhost:3000'),
  })
  .parse(process.env)
