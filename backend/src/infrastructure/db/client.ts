import { drizzle } from 'drizzle-orm/mysql2'
import mysql from 'mysql2/promise'
import { env } from '../../config/env'
import * as schema from './schema'

export const db = drizzle(mysql.createPool(env.DATABASE_URL), { schema, mode: 'default' })
