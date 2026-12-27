import { Hono } from 'hono';
import { z } from 'zod';
import { canWatch } from '../shared/rules';
import type { Course, LessonDetail, Level, Member, VideoProvider } from '../shared/types';
import { requireMember } from './auth';
import { type AppEnv, fail, readBody } from './http';

type CourseRow = {
  id: string; slug: string; title: string; summary: string; description: string; category: string; level: Level;
  instructor: string; cover_url: string | null; is_new: number; is_featured: number;
};
type ModuleRow = { id: string; course_id: string; title: string };
type LessonRow = {
  id: string; course_id: string; module_id: string; slug: string; title: string; duration_seconds: number; is_preview: number;
};
type ProgressRow = { lesson_id: string; completed_at: number | null; last_viewed_at: number };

/** Catálogo completo do aluno em uma ida ao banco. Os dados de vídeo não são nem consultados aqui. */
export async function getCatalog(db: D1Database, member: Member): Promise<Course[]> {
  const [courses, modules, lessons, enrollments, progress] = await db.batch([
    db.prepare("SELECT id, slug, title, summary, description, category, level, instructor, cover_url, is_new, is_featured FROM courses WHERE status = 'published' ORDER BY is_featured DESC, created_at DESC"),
    db.prepare("SELECT m.id, m.course_id, m.title FROM modules m JOIN courses c ON c.id = m.course_id WHERE c.status = 'published' ORDER BY m.position"),
    db.prepare("SELECT l.id, l.course_id, l.module_id, l.slug, l.title, l.duration_seconds, l.is_preview FROM lessons l JOIN courses c ON c.id = l.course_id WHERE c.status = 'published' ORDER BY l.position"),
    db.prepare('SELECT course_id FROM enrollments WHERE member_id = ?').bind(member.id),
    db.prepare('SELECT lesson_id, completed_at, last_viewed_at FROM lesson_progress WHERE member_id = ?').bind(member.id),
  ]);
  const enrolledIds = new Set((enrollments?.results as { course_id: string }[]).map((e) => e.course_id));
  const progressByLesson = new Map((progress?.results as ProgressRow[]).map((p) => [p.lesson_id, p]));
  const lessonsByModule = Map.groupBy(lessons?.results as LessonRow[], (l) => l.module_id);
  const modulesByCourse = Map.groupBy(modules?.results as ModuleRow[], (m) => m.course_id);

  return (courses?.results as CourseRow[]).map((course) => {
    const enrolled = member.role === 'admin' || enrolledIds.has(course.id);
    let last: ProgressRow | null = null;
    const courseModules = (modulesByCourse.get(course.id) ?? []).map((module) => ({
      id: module.id,
      title: module.title,
      lessons: (lessonsByModule.get(module.id) ?? []).map((lesson) => {
        const seen = progressByLesson.get(lesson.id);
        if (seen && (!last || seen.last_viewed_at > last.last_viewed_at)) last = seen;
        return {
          id: lesson.id,
          slug: lesson.slug,
          title: lesson.title,
          durationSeconds: lesson.duration_seconds,
          isPreview: lesson.is_preview === 1,
          completed: seen?.completed_at != null,
          locked: !canWatch({ role: member.role, enrolled, isPreview: lesson.is_preview === 1 }),
        };
      }),
    })).filter((module) => module.lessons.length > 0);
    const lastSeen = last as ProgressRow | null;
    return {
      id: course.id, slug: course.slug, title: course.title, summary: course.summary, description: course.description,
      category: course.category, level: course.level, instructor: course.instructor, coverUrl: course.cover_url,
      isNew: course.is_new === 1, isFeatured: course.is_featured === 1, enrolled,
      lastLessonId: lastSeen?.lesson_id ?? null, lastViewedAt: lastSeen?.last_viewed_at ?? null,
      modules: courseModules,
    };
  });
}

type AccessRow = {
  id: string; description: string; is_preview: number; status: string; enrolled: number;
  video_provider: VideoProvider | null; video_id: string | null; video_hash: string | null;
};

async function getLessonWithAccess(db: D1Database, member: Member, lessonId: string) {
  const row = await db.prepare(
    `SELECT l.id, l.description, l.is_preview, l.video_provider, l.video_id, l.video_hash, c.status,
       EXISTS (SELECT 1 FROM enrollments e WHERE e.member_id = ? AND e.course_id = l.course_id) AS enrolled
     FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?`,
  ).bind(member.id, lessonId).first<AccessRow>();
  if (!row || (row.status !== 'published' && member.role !== 'admin')) return fail(404, 'Aula não encontrada.');
  return { row, allowed: canWatch({ role: member.role, enrolled: row.enrolled === 1, isPreview: row.is_preview === 1 }) };
}

const requireAccess = async (db: D1Database, member: Member, lessonId: string) => {
  const { allowed } = await getLessonWithAccess(db, member, lessonId);
  if (!allowed) fail(403, 'Esta aula faz parte de um curso que não está liberado para você.');
};

export const catalogRoutes = new Hono<AppEnv>()
  .use(requireMember)
  .get('/me', (c) => c.json(c.get('member')))
  .get('/catalog', async (c) => c.json(await getCatalog(c.env.DB, c.get('member'))))
  .get('/lessons/:id', async (c) => {
    const { row, allowed } = await getLessonWithAccess(c.env.DB, c.get('member'), c.req.param('id'));
    const video = allowed && row.video_provider && row.video_id
      ? { provider: row.video_provider, videoId: row.video_id, hash: row.video_hash }
      : null;
    return c.json({ id: row.id, description: row.description, locked: !allowed, video } satisfies LessonDetail);
  })
  .post('/lessons/:id/view', async (c) => {
    const member = c.get('member');
    await requireAccess(c.env.DB, member, c.req.param('id'));
    await c.env.DB.prepare(
      `INSERT INTO lesson_progress (member_id, lesson_id, last_viewed_at) VALUES (?, ?, ?)
       ON CONFLICT (member_id, lesson_id) DO UPDATE SET last_viewed_at = excluded.last_viewed_at`,
    ).bind(member.id, c.req.param('id'), Date.now()).run();
    return c.json({ ok: true });
  })
  .put('/lessons/:id/completion', async (c) => {
    const member = c.get('member');
    const { completed } = await readBody(c, z.object({ completed: z.boolean() }));
    await requireAccess(c.env.DB, member, c.req.param('id'));
    const now = Date.now();
    await c.env.DB.prepare(
      `INSERT INTO lesson_progress (member_id, lesson_id, completed_at, last_viewed_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (member_id, lesson_id) DO UPDATE SET completed_at = excluded.completed_at, last_viewed_at = excluded.last_viewed_at`,
    ).bind(member.id, c.req.param('id'), completed ? now : null, now).run();
    return c.json({ ok: true });
  });
