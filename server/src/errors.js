export class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

export function validate(schema, data) {
  const result = schema.safeParse(data)
  if (result.success) return result.data
  const details = result.error.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }))
  throw new HttpError(400, 'Validation failed', details)
}

// Express 5 forwards errors thrown in sync and async handlers here.
export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) })
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' })
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' })
  console.error(err)
  return res.status(500).json({ error: 'Something went wrong' })
}
