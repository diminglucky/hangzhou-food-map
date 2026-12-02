import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { env } from '../config.js'
import * as schema from './schema.js'

const { Pool } = pg

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: env.nodeEnv === 'test' ? 4 : 12,
})

export const db = drizzle(pool, { schema })
export type Database = typeof db
