import { applyD1Migrations, env } from 'cloudflare:test';
import type { readD1Migrations } from '@cloudflare/vitest-plugin';
import app from '../worker/index';
import { createInvite } from '../worker/auth';

declare global {
  namespace Cloudflare { interface Env { TEST_MIGRATIONS: Awaited<ReturnType<typeof readD1Migrations>> } }
}

export const migrate = () => applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

export type Client = <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => Promise<{ status: number; data: T; raw: string }>;

export function client(cookie = ''): Client {
  return async <T>(method: string, path: string, body?: unknown) => {
    const res = await app.request(`http://localhost/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', cookie },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }, env);
    const raw = await res.text();
    return { status: res.status, data: JSON.parse(raw) as T, raw };
  };
}

export async function createMember(role: 'member' | 'admin' = 'member') {
  const id = crypto.randomUUID();
  const email = `${id}@teste.local`;
  await env.DB.prepare('INSERT INTO members (id, email, name, role, created_at) VALUES (?, ?, ?, ?, 0)').bind(id, email, 'Pessoa', role).run();
  const token = await createInvite(env.DB, id);
  const res = await app.request('http://localhost/api/auth/invite/accept', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, password: 'senha-de-teste' }),
  }, env);
  const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? '';
  return { id, email, token, cookie, api: client(cookie) };
}

const VIDEO = 'https://youtu.be/aqz-KE-bpKQ';
export const VIDEO_ID = 'aqz-KE-bpKQ';
export const courseInput = {
  title: 'Curso de Teste', summary: 'Resumo', description: '', category: 'Geral', level: 'all',
  instructor: 'Instrutor', coverUrl: '', isNew: false, isFeatured: false,
};
export const lessonInput = { title: 'Aula', description: '', durationSeconds: 60, isPreview: false, video: VIDEO };

export async function createCourse(admin: Client) {
  const { data: { id } } = await admin<{ id: string }>('POST', '/admin/courses', courseInput);
  const { data: module } = await admin<{ id: string }>('POST', `/admin/courses/${id}/modules`, { title: 'Módulo' });
  const { data: locked } = await admin<{ id: string }>('POST', `/admin/modules/${module.id}/lessons`, lessonInput);
  const { data: preview } = await admin<{ id: string }>('POST', `/admin/modules/${module.id}/lessons`, { ...lessonInput, title: 'Prévia', isPreview: true });
  await admin('PUT', `/admin/courses/${id}/status`, { status: 'published' });
  return { id, moduleId: module.id, lockedId: locked.id, previewId: preview.id };
}
