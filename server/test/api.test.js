import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { openDatabase } from '../src/db.js'

const SECRET = 'test-secret-that-is-long-enough-for-hs256'
let app
let db

beforeEach(() => {
  db = openDatabase(':memory:')
  // Low bcrypt cost and no rate limit keep the tests fast.
  app = createApp({ db, jwtSecret: SECRET, bcryptRounds: 4, rateLimit: false })
})

const register = (over = {}) =>
  request(app).post('/api/auth/register').send({ name: 'Ayesha', email: 'ayesha@example.com', password: 'password123', ...over })

async function signUp(over) {
  const res = await register(over)
  return res.body.token
}
const as = (token) => ({ Authorization: `Bearer ${token}` })
const validApplication = { company: 'Acme', role: 'Frontend Developer' }

describe('health and unknown routes', () => {
  it('reports health', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })
  it('returns JSON 404 for unknown api routes', async () => {
    const res = await request(app).get('/api/nothing')
    expect(res.status).toBe(404)
    expect(res.body.error).toBe('Not found')
  })
  it('rejects invalid JSON bodies', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json')
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Request body is not valid JSON')
  })
})

describe('registration', () => {
  it('creates an account and returns a token without the password', async () => {
    const res = await register()
    expect(res.status).toBe(201)
    expect(res.body.user).toEqual({ id: expect.any(Number), name: 'Ayesha', email: 'ayesha@example.com' })
    expect(res.body.token).toBeTruthy()
    expect(JSON.stringify(res.body)).not.toMatch(/hash|password/i)
  })
  it('stores a bcrypt hash, not the password', async () => {
    await register()
    const { password_hash: hash } = db.prepare('SELECT password_hash FROM users').get()
    expect(hash).toMatch(/^\$2[aby]\$/)
    expect(hash).not.toContain('password123')
  })
  it('validates the input', async () => {
    const short = await register({ password: 'short' })
    expect(short.status).toBe(400)
    expect(short.body.details[0]).toMatchObject({ field: 'password' })
    expect((await register({ email: 'not-an-email' })).status).toBe(400)
    expect((await register({ name: '   ' })).status).toBe(400)
    expect((await register({ password: 'a'.repeat(73) })).status).toBe(400)
  })
  it('rejects a duplicate email regardless of case', async () => {
    await register()
    const res = await register({ email: 'AYESHA@Example.com' })
    expect(res.status).toBe(409)
  })
})

describe('login and tokens', () => {
  it('logs in with the right password', async () => {
    await register()
    const res = await request(app).post('/api/auth/login').send({ email: 'Ayesha@example.com', password: 'password123' })
    expect(res.status).toBe(200)
    expect(res.body.token).toBeTruthy()
  })
  it('gives the same error for a wrong password and an unknown email', async () => {
    await register()
    const wrong = await request(app).post('/api/auth/login').send({ email: 'ayesha@example.com', password: 'wrongpass1' })
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'password123' })
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(wrong.body.error).toBe(unknown.body.error)
  })
  it('returns the current user for a valid token', async () => {
    const token = await signUp()
    const res = await request(app).get('/api/auth/me').set(as(token))
    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe('ayesha@example.com')
  })
  it('rejects missing, tampered, expired and wrong-algorithm tokens', async () => {
    const token = await signUp()
    expect((await request(app).get('/api/auth/me')).status).toBe(401)
    expect((await request(app).get('/api/auth/me').set(as(token + 'x'))).status).toBe(401)
    const expired = jwt.sign({ sub: '1' }, SECRET, { expiresIn: -10 })
    expect((await request(app).get('/api/auth/me').set(as(expired))).status).toBe(401)
    const noneAlg = jwt.sign({ sub: '1' }, SECRET, { algorithm: 'HS512' })
    expect((await request(app).get('/api/auth/me').set(as(noneAlg))).status).toBe(401)
    const wrongSecret = jwt.sign({ sub: '1' }, 'another-secret-another-secret-12345')
    expect((await request(app).get('/api/auth/me').set(as(wrongSecret))).status).toBe(401)
  })
  it('stops working for a deleted account', async () => {
    const token = await signUp()
    db.prepare('DELETE FROM users').run()
    expect((await request(app).get('/api/auth/me').set(as(token))).status).toBe(401)
  })
})

describe('applications', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/applications')).status).toBe(401)
    expect((await request(app).post('/api/applications').send(validApplication)).status).toBe(401)
  })

  it('creates an application with defaults', async () => {
    const token = await signUp()
    const res = await request(app).post('/api/applications').set(as(token)).send({ company: '  Acme  ', role: 'Dev' })
    expect(res.status).toBe(201)
    expect(res.body.application).toMatchObject({
      company: 'Acme', role: 'Dev', status: 'applied', location: '', url: '', notes: '', appliedDate: null,
    })
  })

  it('validates the fields', async () => {
    const token = await signUp()
    const post = (body) => request(app).post('/api/applications').set(as(token)).send(body)
    expect((await post({ role: 'Dev' })).status).toBe(400)
    expect((await post({ ...validApplication, status: 'ghosted' })).status).toBe(400)
    expect((await post({ ...validApplication, appliedDate: '2026-13-45' })).status).toBe(400)
    expect((await post({ ...validApplication, appliedDate: '10/08/2026' })).status).toBe(400)
    expect((await post({ ...validApplication, notes: 'x'.repeat(2001) })).status).toBe(400)
  })

  it('only accepts http and https links', async () => {
    const token = await signUp()
    const post = (url) => request(app).post('/api/applications').set(as(token)).send({ ...validApplication, url })
    expect((await post('javascript:alert(1)')).status).toBe(400)
    expect((await post('ftp://example.com')).status).toBe(400)
    expect((await post('https://example.com/jobs/1')).status).toBe(201)
    expect((await post('')).status).toBe(201)
  })

  it('ignores fields a client should not control', async () => {
    const token = await signUp()
    const res = await request(app).post('/api/applications').set(as(token)).send({ ...validApplication, userId: 999, id: 999 })
    expect(res.status).toBe(201)
    expect(res.body.application.id).not.toBe(999)
    expect(db.prepare('SELECT user_id FROM applications').get().user_id).not.toBe(999)
  })

  it('reads, updates and deletes an application', async () => {
    const token = await signUp()
    const { body } = await request(app).post('/api/applications').set(as(token)).send(validApplication)
    const id = body.application.id

    const got = await request(app).get(`/api/applications/${id}`).set(as(token))
    expect(got.body.application.company).toBe('Acme')

    const updated = await request(app).patch(`/api/applications/${id}`).set(as(token)).send({ status: 'interview', appliedDate: '2026-10-01' })
    expect(updated.status).toBe(200)
    expect(updated.body.application).toMatchObject({ status: 'interview', appliedDate: '2026-10-01', company: 'Acme' })

    const cleared = await request(app).patch(`/api/applications/${id}`).set(as(token)).send({ appliedDate: '' })
    expect(cleared.body.application.appliedDate).toBeNull()

    expect((await request(app).patch(`/api/applications/${id}`).set(as(token)).send({})).status).toBe(400)
    expect((await request(app).patch(`/api/applications/${id}`).set(as(token)).send({ company: '' })).status).toBe(400)

    expect((await request(app).delete(`/api/applications/${id}`).set(as(token))).status).toBe(204)
    expect((await request(app).get(`/api/applications/${id}`).set(as(token))).status).toBe(404)
  })

  it('returns 404 for unknown and malformed ids', async () => {
    const token = await signUp()
    expect((await request(app).get('/api/applications/9999').set(as(token))).status).toBe(404)
    expect((await request(app).get('/api/applications/abc').set(as(token))).status).toBe(404)
    expect((await request(app).delete('/api/applications/1.5').set(as(token))).status).toBe(404)
  })

  it('keeps each user data private', async () => {
    const alice = await signUp()
    const bob = await signUp({ name: 'Bob', email: 'bob@example.com' })
    const { body } = await request(app).post('/api/applications').set(as(alice)).send(validApplication)
    const id = body.application.id

    expect((await request(app).get(`/api/applications/${id}`).set(as(bob))).status).toBe(404)
    expect((await request(app).patch(`/api/applications/${id}`).set(as(bob)).send({ company: 'Hacked' })).status).toBe(404)
    expect((await request(app).delete(`/api/applications/${id}`).set(as(bob))).status).toBe(404)
    expect((await request(app).get('/api/applications').set(as(bob))).body.applications).toEqual([])

    const still = await request(app).get(`/api/applications/${id}`).set(as(alice))
    expect(still.body.application.company).toBe('Acme')
  })

  it('removes applications when the user is deleted', async () => {
    const token = await signUp()
    await request(app).post('/api/applications').set(as(token)).send(validApplication)
    db.prepare('DELETE FROM users').run()
    expect(db.prepare('SELECT COUNT(*) AS n FROM applications').get().n).toBe(0)
  })
})

describe('listing and stats', () => {
  async function seed() {
    const token = await signUp()
    const add = (body) => request(app).post('/api/applications').set(as(token)).send(body)
    await add({ company: 'Acme', role: 'Frontend Developer', status: 'applied' })
    await add({ company: 'Globex', role: 'React Engineer', status: 'interview' })
    await add({ company: '100% Remote Co', role: 'Backend Developer', status: 'rejected' })
    await add({ company: 'Initech', role: 'Designer', status: 'wishlist' })
    return token
  }

  it('filters by status', async () => {
    const token = await seed()
    const res = await request(app).get('/api/applications?status=interview').set(as(token))
    expect(res.body.applications.map((a) => a.company)).toEqual(['Globex'])
    expect((await request(app).get('/api/applications?status=nope').set(as(token))).status).toBe(400)
  })

  it('searches company and role without case sensitivity', async () => {
    const token = await seed()
    const res = await request(app).get('/api/applications?q=developer').set(as(token))
    expect(res.body.applications.map((a) => a.company).sort()).toEqual(['100% Remote Co', 'Acme'])
  })

  it('treats % and _ in a search as normal characters', async () => {
    const token = await seed()
    const percent = await request(app).get('/api/applications?q=' + encodeURIComponent('%')).set(as(token))
    expect(percent.body.applications.map((a) => a.company)).toEqual(['100% Remote Co'])
    const underscore = await request(app).get('/api/applications?q=_').set(as(token))
    expect(underscore.body.applications).toEqual([])
  })

  it('is safe against SQL injection in the search text', async () => {
    const token = await seed()
    const res = await request(app).get('/api/applications?q=' + encodeURIComponent("' OR 1=1 --")).set(as(token))
    expect(res.status).toBe(200)
    expect(res.body.applications).toEqual([])
    expect(db.prepare('SELECT COUNT(*) AS n FROM applications').get().n).toBe(4)
  })

  it('returns counts and a response rate that ignores the wishlist', async () => {
    const token = await seed()
    const res = await request(app).get('/api/applications/stats').set(as(token))
    expect(res.body).toEqual({
      total: 4,
      byStatus: { wishlist: 1, applied: 1, interview: 1, offer: 0, rejected: 1 },
      responseRate: 67, // 2 responses out of 3 sent applications
    })
  })

  it('returns a null response rate when nothing was sent', async () => {
    const token = await signUp()
    const res = await request(app).get('/api/applications/stats').set(as(token))
    expect(res.body).toMatchObject({ total: 0, responseRate: null })
  })
})
