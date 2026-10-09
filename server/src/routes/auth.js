import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { HttpError, validate } from '../errors.js'
import { signToken } from '../middleware/auth.js'
import { loginSchema, registerSchema } from '../schemas.js'

export function createAuthRouter({ db, jwtSecret, bcryptRounds, requireAuth, limiter }) {
  const router = Router()
  const insertUser = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
  const findByEmail = db.prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?')
  // Compared against when the email is unknown, so both failure cases take about the same time.
  const dummyHash = bcrypt.hashSync('not-a-real-password', bcryptRounds)

  const publicUser = ({ id, name, email }) => ({ id, name, email })

  router.post('/register', limiter, async (req, res) => {
    const { name, email, password } = validate(registerSchema, req.body)
    const passwordHash = await bcrypt.hash(password, bcryptRounds)
    let id
    try {
      id = insertUser.run(name, email, passwordHash).lastInsertRowid
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new HttpError(409, 'An account with this email already exists')
      }
      throw error
    }
    res.status(201).json({ token: signToken(id, jwtSecret), user: { id: Number(id), name, email } })
  })

  router.post('/login', limiter, async (req, res) => {
    const { email, password } = validate(loginSchema, req.body)
    const user = findByEmail.get(email)
    const matches = await bcrypt.compare(password, user?.password_hash ?? dummyHash)
    if (!user || !matches) throw new HttpError(401, 'Incorrect email or password')
    res.json({ token: signToken(user.id, jwtSecret), user: publicUser(user) })
  })

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user })
  })

  return router
}
