import { Router } from 'express'
import { STATUSES } from '../constants.js'
import { HttpError, validate } from '../errors.js'
import { createApplicationSchema, listQuerySchema, updateApplicationSchema } from '../schemas.js'

// Whitelist that maps API fields to columns. Only these names are ever placed in SQL.
const COLUMNS = {
  company: 'company', role: 'role', status: 'status', location: 'location',
  url: 'url', notes: 'notes', appliedDate: 'applied_date',
}

const toApplication = (row) => ({
  id: row.id,
  company: row.company,
  role: row.role,
  status: row.status,
  location: row.location,
  url: row.url,
  notes: row.notes,
  appliedDate: row.applied_date,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

export function createApplicationsRouter({ db, requireAuth }) {
  const router = Router()
  router.use(requireAuth)

  // Every query includes user_id, so one user can never read or change another user's data.
  const findOwned = db.prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')

  const getOwnedOrFail = (req) => {
    const id = Number(req.params.id)
    const row = Number.isInteger(id) ? findOwned.get(id, req.user.id) : undefined
    if (!row) throw new HttpError(404, 'Application not found')
    return row
  }

  router.get('/', (req, res) => {
    const { status, q } = validate(listQuerySchema, req.query)
    const where = ['user_id = ?']
    const params = [req.user.id]
    if (status) {
      where.push('status = ?')
      params.push(status)
    }
    if (q) {
      // Escape LIKE wildcards so searching for "%" or "_" matches the literal character.
      const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`
      where.push("(company LIKE ? ESCAPE '\\' OR role LIKE ? ESCAPE '\\')")
      params.push(like, like)
    }
    const rows = db
      .prepare(`SELECT * FROM applications WHERE ${where.join(' AND ')} ORDER BY updated_at DESC, id DESC`)
      .all(...params)
    res.json({ applications: rows.map(toApplication) })
  })

  router.get('/stats', (req, res) => {
    const rows = db
      .prepare('SELECT status, COUNT(*) AS count FROM applications WHERE user_id = ? GROUP BY status')
      .all(req.user.id)
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]))
    for (const { status, count } of rows) byStatus[status] = count

    const total = Object.values(byStatus).reduce((a, b) => a + b, 0)
    // Response rate only counts applications that were actually sent (not the wishlist).
    const sent = total - byStatus.wishlist
    const responded = byStatus.interview + byStatus.offer + byStatus.rejected
    res.json({ total, byStatus, responseRate: sent ? Math.round((responded / sent) * 100) : null })
  })

  router.post('/', (req, res) => {
    const data = validate(createApplicationSchema, req.body)
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO applications (user_id, company, role, status, location, url, notes, applied_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(req.user.id, data.company, data.role, data.status, data.location, data.url, data.notes, data.appliedDate)
    res.status(201).json({ application: toApplication(findOwned.get(lastInsertRowid, req.user.id)) })
  })

  router.get('/:id', (req, res) => {
    res.json({ application: toApplication(getOwnedOrFail(req)) })
  })

  router.patch('/:id', (req, res) => {
    const row = getOwnedOrFail(req)
    const changes = validate(updateApplicationSchema, req.body)
    const keys = Object.keys(changes)
    const assignments = keys.map((key) => `${COLUMNS[key]} = ?`).join(', ')
    db.prepare(`UPDATE applications SET ${assignments}, updated_at = datetime('now') WHERE id = ? AND user_id = ?`)
      .run(...keys.map((key) => changes[key]), row.id, req.user.id)
    res.json({ application: toApplication(findOwned.get(row.id, req.user.id)) })
  })

  router.delete('/:id', (req, res) => {
    const row = getOwnedOrFail(req)
    db.prepare('DELETE FROM applications WHERE id = ? AND user_id = ?').run(row.id, req.user.id)
    res.status(204).end()
  })

  return router
}
