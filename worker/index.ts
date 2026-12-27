import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { PublicCourse } from '../shared/types';
import { adminRoutes } from './admin';
import { authRoutes } from './auth';
import { catalogRoutes } from './catalog';
import { type AppEnv, fail } from './http';

const app = new Hono<AppEnv>().basePath('/api');

app.use(async (c, next) => {
  // Barra escrita vinda de outro site, além do SameSite=Lax do cookie.
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('origin');
    if (origin && origin !== new URL(c.req.url).origin) fail(403, 'Origem não permitida.');
  }
  await next();
  c.header('Cache-Control', 'no-store');
  c.header('X-Content-Type-Options', 'nosniff');
});

app.get('/public', async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT slug, title, summary, category, cover_url AS coverUrl FROM courses WHERE status = 'published' ORDER BY is_featured DESC, created_at DESC LIMIT 6",
  ).all<PublicCourse>();
  return c.json({ contactUrl: c.env.CONTACT_URL || null, courses: results });
});
app.route('/auth', authRoutes);
app.route('/admin', adminRoutes);
app.route('/', catalogRoutes);

app.notFound((c) => c.json({ error: 'Não encontrado.' }, 404));
app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  console.error(JSON.stringify({ tag: '[VideoLibrary]', event: 'error', path: c.req.path, message: String(error) }));
  return c.json({ error: 'Algo deu errado do nosso lado. Tente de novo.' }, 500);
});

export default app;
