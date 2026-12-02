import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { env } from './config/env'
import { api } from './interface/http/routes'

const app = new Hono()
app.use(cors({ origin: env.CORS_ORIGIN }))
app.get('/health', (c) => c.json({ ok: true }))
app.route('/api', api)
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Internal Server Error' }, 500)
})

export default { port: env.PORT, fetch: app.fetch }
