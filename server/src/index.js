import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { openDatabase } from './db.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const isProduction = process.env.NODE_ENV === 'production'

let jwtSecret = process.env.JWT_SECRET
if (!jwtSecret) {
  if (isProduction) {
    console.error('JWT_SECRET must be set in production.')
    process.exit(1)
  }
  jwtSecret = crypto.randomBytes(32).toString('hex')
  console.warn('JWT_SECRET is not set. Using a temporary secret, so logins reset when the server restarts.')
} else if (isProduction && jwtSecret.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters in production.')
  process.exit(1)
}

const db = openDatabase(process.env.DATABASE_FILE ?? path.join(here, '../data/tracker.db'))
const trustProxy = process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : false
const app = createApp({ db, jwtSecret, trustProxy, staticDir: path.join(here, '../../client/dist') })

const port = Number(process.env.PORT ?? 3001)
app.listen(port, () => console.log(`API running on http://localhost:${port}`))
