import { Hono } from 'hono';
import { z } from 'zod';
import { slugify } from '../shared/rules';
import type { AdminCourse, AdminCourseRow, AdminMember, CourseStatus, Level, Member, VideoProvider } from '../shared/types';
import { parseVideoInput } from '../shared/video';
import { createInvite, requireAdmin, requireMember } from './auth';
import { type AppEnv, fail, log, readBody } from './http';

const text = (label: string, max: number) =>
  z.string().trim().min(1, `Preencha o campo ${label}.`).max(max, `O campo ${label} aceita até ${max} caracteres.`);

const courseSchema = z.object({
  title: text('título', 120),
  summary: text('resumo', 200),
  description: z.string().trim().max(5000, 'A descrição aceita até 5000 caracteres.'),
  category: text('categoria', 40),
  level: z.enum(['beginner', 'intermediate', 'advanced', 'all']),
  instructor: text('instrutor', 80),
  coverUrl: z.union([z.literal(''), z.url({ protocol: /^https$/, error: 'A capa precisa ser um link https.' }).max(500)]),
  isNew: z.boolean(),
  isFeatured: z.boolean(),
});
const moduleSchema = z.object({ title: text('título', 120) });
const lessonSchema = z.object({
  title: text('título', 120),
  description: z.string().trim().max(5000, 'A descrição aceita até 5000 caracteres.'),
  durationSeconds: z.number('Informe a duração.').int().min(0).max(86_400, 'A duração máxima é 24 horas.'),
  isPreview: z.boolean(),
  video: z.string().trim().max(2000),
});
const moveSchema = z.object({ direction: z.enum(['up', 'down']) });
const memberSchema = z.object({
  name: text('nome', 80),
  email: z.string().trim().toLowerCase().pipe(z.email('Informe um e-mail válido.').max(254)),
});

async function uniqueSlug(title: string, taken: (slug: string) => Promise<boolean>) {
  const base = slugify(title);
  for (let i = 1; i <= 20; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!(await taken(slug))) return slug;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

function readVideo(input: string) {
  if (!input) return null;
  return parseVideoInput(input) ?? fail(400, 'Não reconheci o vídeo. Cole um link do YouTube, um link do VK ou o código de incorporação.');
}

/** Troca de posição com o vizinho e renumera, para posições repetidas nunca travarem a ordem. */
async function move(db: D1Database, table: 'modules' | 'lessons', parent: 'course_id' | 'module_id', id: string, direction: 'up' | 'down') {
  const { results } = await db.prepare(
    `SELECT id FROM ${table} WHERE ${parent} = (SELECT ${parent} FROM ${table} WHERE id = ?) ORDER BY position, id`,
  ).bind(id).all<{ id: string }>();
  const ids = results.map((r) => r.id);
  const from = ids.indexOf(id);
  if (from === -1) fail(404, 'Item não encontrado.');
  const to = direction === 'up' ? from - 1 : from + 1;
  if (to < 0 || to >= ids.length) return;
  ids.splice(to, 0, ...ids.splice(from, 1));
  await db.batch(ids.map((itemId, position) => db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`).bind(position, itemId)));
}

const ensureChanged = (result: D1Result, message: string) => {
  if (result.meta.changes === 0) fail(404, message);
};

export const adminRoutes = new Hono<AppEnv>()
  .use(requireMember, requireAdmin)

  // Cursos
  .get('/courses', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT c.id, c.title, c.category, c.status,
         (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessonCount,
         (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS memberCount
       FROM courses c ORDER BY c.created_at DESC`,
    ).all<AdminCourseRow>();
    return c.json(results);
  })
  .post('/courses', async (c) => {
    const data = await readBody(c, courseSchema);
    const db = c.env.DB;
    const id = crypto.randomUUID();
    const slug = await uniqueSlug(data.title, async (s) => !!(await db.prepare('SELECT 1 FROM courses WHERE slug = ?').bind(s).first()));
    await db.prepare(
      'INSERT INTO courses (id, slug, title, summary, description, category, level, instructor, cover_url, is_new, is_featured, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(id, slug, data.title, data.summary, data.description, data.category, data.level, data.instructor, data.coverUrl || null, +data.isNew, +data.isFeatured, Date.now()).run();
    log('course_created', { courseId: id });
    return c.json({ id }, 201);
  })
  .get('/courses/:id', async (c) => {
    const db = c.env.DB;
    const id = c.req.param('id');
    const [courseResult, moduleResult, lessonResult] = await db.batch([
      db.prepare('SELECT * FROM courses WHERE id = ?').bind(id),
      db.prepare('SELECT id, title FROM modules WHERE course_id = ? ORDER BY position, id').bind(id),
      db.prepare('SELECT * FROM lessons WHERE course_id = ? ORDER BY position, id').bind(id),
    ]);
    type Row = {
      id: string; slug: string; title: string; summary: string; description: string; category: string; level: Level;
      instructor: string; cover_url: string | null; status: CourseStatus; is_new: number; is_featured: number;
    };
    type LessonRow = {
      id: string; module_id: string; title: string; description: string; duration_seconds: number; is_preview: number;
      video_provider: VideoProvider | null; video_id: string | null; video_hash: string | null;
    };
    const row = (courseResult?.results as Row[])[0];
    if (!row) return fail(404, 'Curso não encontrado.');
    const byModule = Map.groupBy(lessonResult?.results as LessonRow[], (l) => l.module_id);
    return c.json({
      id: row.id, slug: row.slug, title: row.title, summary: row.summary, description: row.description,
      category: row.category, level: row.level, instructor: row.instructor, coverUrl: row.cover_url,
      status: row.status, isNew: row.is_new === 1, isFeatured: row.is_featured === 1,
      modules: (moduleResult?.results as { id: string; title: string }[]).map((m) => ({
        ...m,
        lessons: (byModule.get(m.id) ?? []).map((l) => ({
          id: l.id, title: l.title, description: l.description, durationSeconds: l.duration_seconds, isPreview: l.is_preview === 1,
          video: l.video_provider && l.video_id ? { provider: l.video_provider, videoId: l.video_id, hash: l.video_hash } : null,
        })),
      })),
    } satisfies AdminCourse);
  })
  .put('/courses/:id', async (c) => {
    const data = await readBody(c, courseSchema);
    ensureChanged(await c.env.DB.prepare(
      'UPDATE courses SET title = ?, summary = ?, description = ?, category = ?, level = ?, instructor = ?, cover_url = ?, is_new = ?, is_featured = ? WHERE id = ?',
    ).bind(data.title, data.summary, data.description, data.category, data.level, data.instructor, data.coverUrl || null, +data.isNew, +data.isFeatured, c.req.param('id')).run(), 'Curso não encontrado.');
    return c.json({ ok: true });
  })
  .put('/courses/:id/status', async (c) => {
    const { status } = await readBody(c, z.object({ status: z.enum(['draft', 'published', 'archived']) }));
    const id = c.req.param('id');
    if (status === 'published' && !(await c.env.DB.prepare('SELECT 1 FROM lessons WHERE course_id = ?').bind(id).first())) {
      fail(400, 'Adicione pelo menos uma aula antes de publicar.');
    }
    ensureChanged(await c.env.DB.prepare('UPDATE courses SET status = ? WHERE id = ?').bind(status, id).run(), 'Curso não encontrado.');
    log('course_status', { courseId: id, status });
    return c.json({ ok: true });
  })
  .delete('/courses/:id', async (c) => {
    const row = await c.env.DB.prepare('SELECT status FROM courses WHERE id = ?').bind(c.req.param('id')).first<{ status: CourseStatus }>();
    if (!row) return fail(404, 'Curso não encontrado.');
    if (row.status === 'published') return fail(409, 'Arquive o curso antes de excluir.');
    await c.env.DB.prepare('DELETE FROM courses WHERE id = ?').bind(c.req.param('id')).run();
    log('course_deleted', { courseId: c.req.param('id') });
    return c.json({ ok: true });
  })

  // Módulos
  .post('/courses/:id/modules', async (c) => {
    const { title } = await readBody(c, moduleSchema);
    const courseId = c.req.param('id');
    const id = crypto.randomUUID();
    ensureChanged(await c.env.DB.prepare(
      `INSERT INTO modules (id, course_id, title, position)
       SELECT ?, id, ?, (SELECT COALESCE(MAX(position) + 1, 0) FROM modules WHERE course_id = ?) FROM courses WHERE id = ?`,
    ).bind(id, title, courseId, courseId).run(), 'Curso não encontrado.');
    return c.json({ id }, 201);
  })
  .put('/modules/:id', async (c) => {
    const { title } = await readBody(c, moduleSchema);
    ensureChanged(await c.env.DB.prepare('UPDATE modules SET title = ? WHERE id = ?').bind(title, c.req.param('id')).run(), 'Módulo não encontrado.');
    return c.json({ ok: true });
  })
  .post('/modules/:id/move', async (c) => {
    await move(c.env.DB, 'modules', 'course_id', c.req.param('id'), (await readBody(c, moveSchema)).direction);
    return c.json({ ok: true });
  })
  .delete('/modules/:id', async (c) => {
    const id = c.req.param('id');
    if (await c.env.DB.prepare('SELECT 1 FROM lessons WHERE module_id = ?').bind(id).first()) {
      fail(409, 'Exclua as aulas deste módulo primeiro.');
    }
    ensureChanged(await c.env.DB.prepare('DELETE FROM modules WHERE id = ?').bind(id).run(), 'Módulo não encontrado.');
    return c.json({ ok: true });
  })

  // Aulas
  .post('/modules/:id/lessons', async (c) => {
    const data = await readBody(c, lessonSchema);
    const video = readVideo(data.video);
    const db = c.env.DB;
    const moduleId = c.req.param('id');
    const module = await db.prepare('SELECT course_id FROM modules WHERE id = ?').bind(moduleId).first<{ course_id: string }>();
    if (!module) return fail(404, 'Módulo não encontrado.');
    const id = crypto.randomUUID();
    const slug = await uniqueSlug(data.title, async (s) =>
      !!(await db.prepare('SELECT 1 FROM lessons WHERE course_id = ? AND slug = ?').bind(module.course_id, s).first()));
    await db.prepare(
      `INSERT INTO lessons (id, course_id, module_id, slug, title, description, duration_seconds, is_preview, video_provider, video_id, video_hash, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position) + 1, 0) FROM lessons WHERE module_id = ?))`,
    ).bind(id, module.course_id, moduleId, slug, data.title, data.description, data.durationSeconds, +data.isPreview, video?.provider ?? null, video?.videoId ?? null, video?.hash ?? null, moduleId).run();
    return c.json({ id }, 201);
  })
  .put('/lessons/:id', async (c) => {
    const data = await readBody(c, lessonSchema);
    const video = readVideo(data.video);
    ensureChanged(await c.env.DB.prepare(
      'UPDATE lessons SET title = ?, description = ?, duration_seconds = ?, is_preview = ?, video_provider = ?, video_id = ?, video_hash = ? WHERE id = ?',
    ).bind(data.title, data.description, data.durationSeconds, +data.isPreview, video?.provider ?? null, video?.videoId ?? null, video?.hash ?? null, c.req.param('id')).run(), 'Aula não encontrada.');
    return c.json({ ok: true });
  })
  .post('/lessons/:id/move', async (c) => {
    await move(c.env.DB, 'lessons', 'module_id', c.req.param('id'), (await readBody(c, moveSchema)).direction);
    return c.json({ ok: true });
  })
  .delete('/lessons/:id', async (c) => {
    const id = c.req.param('id');
    const row = await c.env.DB.prepare(
      'SELECT c.status, (SELECT COUNT(*) FROM lessons x WHERE x.course_id = c.id) AS total FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?',
    ).bind(id).first<{ status: CourseStatus; total: number }>();
    if (!row) return fail(404, 'Aula não encontrada.');
    if (row.status === 'published' && row.total === 1) return fail(409, 'Um curso publicado precisa de pelo menos uma aula.');
    await c.env.DB.prepare('DELETE FROM lessons WHERE id = ?').bind(id).run();
    return c.json({ ok: true });
  })

  // Alunos e matrículas
  .get('/members', async (c) => {
    const [members, enrollments] = await c.env.DB.batch([
      c.env.DB.prepare('SELECT id, email, name, role, password_hash IS NOT NULL AS active FROM members ORDER BY created_at DESC'),
      c.env.DB.prepare('SELECT member_id, course_id FROM enrollments'),
    ]);
    const byMember = Map.groupBy(enrollments?.results as { member_id: string; course_id: string }[], (e) => e.member_id);
    return c.json((members?.results as (Member & { active: number })[]).map((m): AdminMember => ({
      ...m, active: m.active === 1, courseIds: (byMember.get(m.id) ?? []).map((e) => e.course_id),
    })));
  })
  .post('/members', async (c) => {
    const { name, email } = await readBody(c, memberSchema);
    const id = crypto.randomUUID();
    const result = await c.env.DB.prepare('INSERT INTO members (id, email, name, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING')
      .bind(id, email, name, Date.now()).run();
    if (result.meta.changes === 0) fail(409, 'Já existe uma pessoa com este e-mail.');
    log('member_created', { memberId: id });
    return c.json({ id, inviteToken: await createInvite(c.env.DB, id) }, 201);
  })
  .post('/members/:id/invite', async (c) => {
    const id = c.req.param('id');
    if (!(await c.env.DB.prepare('SELECT 1 FROM members WHERE id = ?').bind(id).first())) fail(404, 'Pessoa não encontrada.');
    return c.json({ inviteToken: await createInvite(c.env.DB, id) });
  })
  .put('/members/:id/role', async (c) => {
    const { role } = await readBody(c, z.object({ role: z.enum(['member', 'admin']) }));
    const id = c.req.param('id');
    if (id === c.get('member').id) fail(409, 'Você não pode mudar o próprio papel.');
    ensureChanged(await c.env.DB.prepare('UPDATE members SET role = ? WHERE id = ?').bind(role, id).run(), 'Pessoa não encontrada.');
    log('member_role', { memberId: id, role, by: c.get('member').id });
    return c.json({ ok: true });
  })
  .delete('/members/:id', async (c) => {
    const id = c.req.param('id');
    if (id === c.get('member').id) fail(409, 'Você não pode excluir a própria conta.');
    ensureChanged(await c.env.DB.prepare('DELETE FROM members WHERE id = ?').bind(id).run(), 'Pessoa não encontrada.');
    log('member_deleted', { memberId: id, by: c.get('member').id });
    return c.json({ ok: true });
  })
  .put('/members/:id/courses/:courseId', async (c) => {
    const { enrolled } = await readBody(c, z.object({ enrolled: z.boolean() }));
    const { id, courseId } = c.req.param();
    if (enrolled) {
      const [exists] = await c.env.DB.batch([
        c.env.DB.prepare('SELECT m.id FROM members m, courses c WHERE m.id = ? AND c.id = ?').bind(id, courseId),
        c.env.DB.prepare('INSERT INTO enrollments (member_id, course_id, created_at) SELECT m.id, c.id, ? FROM members m, courses c WHERE m.id = ? AND c.id = ? ON CONFLICT DO NOTHING')
          .bind(Date.now(), id, courseId),
      ]);
      if (exists?.results.length === 0) fail(404, 'Pessoa ou curso não encontrado.');
    } else {
      await c.env.DB.prepare('DELETE FROM enrollments WHERE member_id = ? AND course_id = ?').bind(id, courseId).run();
    }
    log('enrollment', { memberId: id, courseId, enrolled, by: c.get('member').id });
    return c.json({ ok: true });
  });
