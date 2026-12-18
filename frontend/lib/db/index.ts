import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://biblioteca:biblioteca@127.0.0.1:5432/biblioteca'

export const pool = new Pool({
  connectionString,
  max: 10,
})

export const db = drizzle(pool, { schema })
