import { get, put } from '@vercel/blob'
import { Pool } from 'pg'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { initial, type Store } from '../src/catalog.ts'
type Change = (s: Store) => Store
let pool: Pool | undefined
let schema: Promise<unknown> | undefined
export const storage = process.env.DATABASE_URL
  ? 'PostgreSQL'
  : process.env.BLOB_READ_WRITE_TOKEN
    ? 'Private blob'
    : 'Local disk'
const queue = new Map<string, Promise<Store>>()
async function disk(key: string, change?: Change) {
  const dir = process.env.LUXORA_DATA || '.cache/orders'
  const file = dir + '/' + key + '.json'
  const previous = queue.get(key)
  const task = (async () => {
    if (previous) await previous.catch(() => undefined)
    let current: Store
    try {
      current = JSON.parse(await readFile(file, 'utf-8'))
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      current = initial()
    }
    const next = change?.(current) || current
    if (next !== current) {
      await mkdir(dir, { recursive: true })
      const tmp = file + randomUUID()
      await writeFile(tmp, JSON.stringify(next), { mode: 0o600 })
      await rename(tmp, file)
    }
    return next
  })()
  queue.set(key, task)
  try {
    return await task
  } finally {
    if (queue.get(key) === task) queue.delete(key)
  }
}
async function blob(key: string, change?: Change) {
  const path = 'orders/v1/' + key + '.json'
  for (let i = 0; i < 4; i++) {
    const item = await get(path, { access: 'private', useCache: false })
    const current: Store =
      item?.statusCode === 200 ? await new Response(item.stream).json() : initial()
    const next = change?.(current) || current
    if (next === current) return current
    try {
      await put(path, JSON.stringify(next), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        ...(item ? { allowOverwrite: true, ifMatch: item.blob.etag } : { allowOverwrite: false }),
      })
      return next
    } catch (e) {
      if (i === 3 || !/precondition|already exists|condition failed/i.test((e as Error).message))
        throw e
      await new Promise((r) => setTimeout(r, 60 * (i + 1)))
    }
  }
  throw new Error('Please retry the update.')
}
async function postgres(key: string, change?: Change) {
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 3, allowExitOnIdle: true })
  schema ??= pool
    .query(
      'CREATE TABLE IF NOT EXISTS luxora_sessions (id text PRIMARY KEY, state jsonb NOT NULL, updated_at timestamptz DEFAULT now())',
    )
    .catch((err) => {
      schema = undefined
      throw err
    })
  await schema
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    if (change)
      await client.query(
        'INSERT INTO luxora_sessions (id, state) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [key, initial()],
      )
    const result = await client.query(
      'SELECT state FROM luxora_sessions WHERE id=$1' + (change ? ' FOR UPDATE' : ''),
      [key],
    )
    const current: Store = result.rows[0]?.state || initial()
    const next = change?.(current) || current
    if (next !== current)
      await client.query('UPDATE luxora_sessions SET state=$2,updated_at=now() WHERE id=$1', [
        key,
        next,
      ])
    await client.query('COMMIT')
    return next
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}
export async function transact(key: string, change?: Change) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Session unavailable.')
  if (process.env.DATABASE_URL) return postgres(key, change)
  if (process.env.BLOB_READ_WRITE_TOKEN) return blob(key, change)
  if (process.env.VERCEL) throw Error('No durable storage.')
  return disk(key, change)
}
