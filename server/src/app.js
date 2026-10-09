import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { rateLimit as createRateLimiter } from 'express-rate-limit'
import helmet from 'helmet'
import { errorHandler } from './errors.js'
import { createRequireAuth } from './middleware/auth.js'
import { createApplicationsRouter } from './routes/applications.js'
import { createAuthRouter } from './routes/auth.js'

export function createApp({ db, jwtSecret, bcryptRounds = 12, rateLimit = true, staticDir = null, trustProxy = false }) {
  const app = express()
  // Behind a reverse proxy, trust its forwarded address so the rate limiter sees real client IPs.
  if (trustProxy) app.set('trust proxy', trustProxy)
  app.use(helmet())
  app.use(express.json({ limit: '100kb' }))

  const requireAuth = createRequireAuth({ db, jwtSecret })
  // Limits repeated sign in and sign up attempts from one address.
  const limiter = rateLimit
    ? createRateLimiter({
        windowMs: 15 * 60 * 1000,
        limit: 30,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { error: 'Too many attempts. Please try again later.' },
      })
    : (_req, _res, next) => next()

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))
  app.use('/api/auth', createAuthRouter({ db, jwtSecret, bcryptRounds, requireAuth, limiter }))
  app.use('/api/applications', createApplicationsRouter({ db, requireAuth }))
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  // In production the server also serves the built React app.
  if (staticDir && fs.existsSync(staticDir)) {
    app.use(express.static(staticDir))
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(staticDir, 'index.html')))
  }

  app.use(errorHandler)
  return app
}
