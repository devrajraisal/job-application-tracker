import jwt from 'jsonwebtoken'
import { HttpError } from '../errors.js'

export function signToken(userId, secret) {
  return jwt.sign({ sub: String(userId) }, secret, { algorithm: 'HS256', expiresIn: '7d' })
}

export function createRequireAuth({ db, jwtSecret }) {
  const findUser = db.prepare('SELECT id, name, email FROM users WHERE id = ?')

  return (req, _res, next) => {
    const [scheme, token] = (req.get('authorization') ?? '').split(' ')
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Authentication required')

    let payload
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] })
    } catch {
      throw new HttpError(401, 'Invalid or expired token')
    }

    // The user is loaded on every request, so deleted accounts lose access immediately.
    const user = findUser.get(Number(payload.sub))
    if (!user) throw new HttpError(401, 'Invalid or expired token')
    req.user = user
    next()
  }
}
