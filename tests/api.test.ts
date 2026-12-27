import { env } from 'cloudflare:test';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AdminCourse, Course, LessonDetail } from '../shared/types';
import app from '../worker/index';
import { client, courseInput, createCourse, createMember, lessonInput, migrate, VIDEO_ID } from './setup';

let admin: Awaited<ReturnType<typeof createMember>>;
let student: Awaited<ReturnType<typeof createMember>>;
let course: Awaited<ReturnType<typeof createCourse>>;
beforeAll(async () => {
  await migrate();
  admin = await createMember('admin');
  student = await createMember();
  course = await createCourse(admin.api);
});

describe('login', () => {
  it('visitante não acessa nada além do público', async () => {
    for (const path of ['/me', '/catalog', `/lessons/${course.lockedId}`, '/admin/members', '/admin/courses']) {
      expect((await client()('GET', path)).status).toBe(401);
    }
    const res = await client()('GET', '/public');
    expect(res.status).toBe(200);
    expect(res.raw).not.toContain(VIDEO_ID);
  });
  it('entra com a senha certa e responde igual para senha errada e e-mail inexistente', async () => {
    expect((await client()('POST', '/auth/login', { email: student.email.toUpperCase(), password: 'senha-de-teste' })).status).toBe(200);
    const wrong = await client()('POST', '/auth/login', { email: student.email, password: 'outra' });
    const unknown = await client()('POST', '/auth/login', { email: 'ninguem@teste.local', password: 'outra' });
    expect([wrong.status, wrong.raw]).toEqual([401, unknown.raw]);
    expect(unknown.status).toBe(401);
  });
  it('convite vale uma vez, expira e invalida sessões antigas', async () => {
    const person = await createMember();
    expect((await client()('POST', '/auth/invite/accept', { token: person.token, password: 'nova-senha' })).status).toBe(404);
    const { data } = await admin.api<{ inviteToken: string }>('POST', `/admin/members/${person.id}/invite`);
    expect((await client()('POST', '/auth/invite/accept', { token: data.inviteToken, password: 'curta' })).status).toBe(400);
    expect((await client()('POST', '/auth/invite/accept', { token: data.inviteToken, password: 'nova-senha' })).status).toBe(200);
    expect((await person.api('GET', '/me')).status).toBe(401);
    const again = await admin.api<{ inviteToken: string }>('POST', `/admin/members/${person.id}/invite`);
    await env.DB.prepare('UPDATE invites SET expires_at = 1 WHERE member_id = ?').bind(person.id).run();
    expect((await client()('POST', '/auth/invite/check', { token: again.data.inviteToken })).status).toBe(404);
  });
  it('informa a sessão sem erro para visitante', async () => {
    expect((await client()('GET', '/auth/session')).data).toEqual({ member: null });
    const { data } = await student.api<{ member: { role: string } }>('GET', '/auth/session');
    expect(data.member.role).toBe('member');
  });
  it('sessão vencida e saída derrubam o acesso', async () => {
    const a = await createMember();
    await env.DB.prepare('UPDATE sessions SET expires_at = 1 WHERE member_id = ?').bind(a.id).run();
    expect((await a.api('GET', '/me')).status).toBe(401);
    const b = await createMember();
    await b.api('POST', '/auth/logout');
    expect((await b.api('GET', '/me')).status).toBe(401);
  });
  it('não guarda senha nem token em texto', async () => {
    const dump = JSON.stringify([
      (await env.DB.prepare('SELECT * FROM members').all()).results, (await env.DB.prepare('SELECT * FROM sessions').all()).results,
    ]);
    expect(dump).not.toContain('senha-de-teste');
    expect(dump).not.toContain(student.cookie.split('=')[1]);
  });
  it('recusa escrita vinda de outro site', async () => {
    const res = await app.request('http://localhost/api/auth/logout', { method: 'POST', headers: { origin: 'https://outro.site', cookie: student.cookie } }, env);
    expect(res.status).toBe(403);
  });
  it('limita tentativas de senha', async () => {
    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await client()('POST', '/auth/login', { email: 'alvo@teste.local', password: 'x' })).status);
    expect(statuses).toContain(429);
  });
});

describe('acesso às aulas', () => {
  it('sem matrícula, o vídeo nunca sai do servidor', async () => {
    const catalog = await student.api<Course[]>('GET', '/catalog');
    expect(catalog.raw).not.toContain(VIDEO_ID);
    expect(catalog.data[0]?.modules[0]?.lessons.map((l) => l.locked)).toEqual([true, false]);
    const lesson = await student.api<LessonDetail>('GET', `/lessons/${course.lockedId}`);
    expect(lesson.data).toMatchObject({ locked: true, video: null });
    expect(lesson.raw).not.toContain(VIDEO_ID);
  });
  it('prévia abre para quem está logado', async () => {
    expect((await student.api<LessonDetail>('GET', `/lessons/${course.previewId}`)).data.video?.videoId).toBe(VIDEO_ID);
  });
  it('sem matrícula, concluir ou registrar visita é recusado e nada é gravado', async () => {
    expect((await student.api('PUT', `/lessons/${course.lockedId}/completion`, { completed: true })).status).toBe(403);
    expect((await student.api('POST', `/lessons/${course.lockedId}/view`)).status).toBe(403);
    expect(await env.DB.prepare('SELECT 1 FROM lesson_progress WHERE lesson_id = ?').bind(course.lockedId).first()).toBeNull();
  });
  it('matricular libera; revogar bloqueia; liberar de novo devolve o progresso', async () => {
    const path = `/admin/members/${student.id}/courses/${course.id}`;
    const isLocked = async () => (await student.api<LessonDetail>('GET', `/lessons/${course.lockedId}`)).data.locked;
    await admin.api('PUT', path, { enrolled: true });
    expect(await isLocked()).toBe(false);
    expect((await student.api('PUT', `/lessons/${course.lockedId}/completion`, { completed: true })).status).toBe(200);
    await admin.api('PUT', path, { enrolled: false });
    expect(await isLocked()).toBe(true);
    await admin.api('PUT', path, { enrolled: true });
    const { data } = await student.api<Course[]>('GET', '/catalog');
    expect(data[0]?.modules[0]?.lessons[0]?.completed).toBe(true);
  });
  it('rever uma aula não desfaz a conclusão, e dá para desmarcar', async () => {
    await student.api('POST', `/lessons/${course.lockedId}/view`);
    const completed = async () => (await student.api<Course[]>('GET', '/catalog')).data[0]?.modules[0]?.lessons[0]?.completed;
    expect(await completed()).toBe(true);
    await student.api('PUT', `/lessons/${course.lockedId}/completion`, { completed: false });
    expect(await completed()).toBe(false);
  });
  it('o progresso de um aluno não aparece no outro', async () => {
    const other = await createMember();
    await admin.api('PUT', `/admin/members/${other.id}/courses/${course.id}`, { enrolled: true });
    await student.api('PUT', `/lessons/${course.lockedId}/completion`, { completed: true });
    const { data } = await other.api<Course[]>('GET', '/catalog');
    expect(data[0]?.modules[0]?.lessons[0]?.completed).toBe(false);
    expect(data[0]?.lastViewedAt).toBeNull();
  });
  it('curso fora do ar some e a aula dele responde 404', async () => {
    const hidden = await createCourse(admin.api);
    await admin.api('PUT', `/admin/courses/${hidden.id}/status`, { status: 'archived' });
    expect((await student.api<Course[]>('GET', '/catalog')).data.some((c) => c.id === hidden.id)).toBe(false);
    expect((await student.api('GET', `/lessons/${hidden.previewId}`)).status).toBe(404);
  });
});

describe('admin', () => {
  it('aluno recebe 404 em todas as rotas do admin', async () => {
    const routes: [string, string][] = [
      ['GET', '/admin/courses'], ['POST', '/admin/courses'], ['GET', `/admin/courses/${course.id}`], ['PUT', `/admin/courses/${course.id}`],
      ['PUT', `/admin/courses/${course.id}/status`], ['DELETE', `/admin/courses/${course.id}`], ['POST', `/admin/courses/${course.id}/modules`],
      ['PUT', `/admin/modules/${course.moduleId}`], ['POST', `/admin/modules/${course.moduleId}/move`], ['DELETE', `/admin/modules/${course.moduleId}`],
      ['POST', `/admin/modules/${course.moduleId}/lessons`], ['PUT', `/admin/lessons/${course.lockedId}`], ['POST', `/admin/lessons/${course.lockedId}/move`],
      ['DELETE', `/admin/lessons/${course.lockedId}`], ['GET', '/admin/members'], ['POST', '/admin/members'], ['POST', `/admin/members/${student.id}/invite`],
      ['PUT', `/admin/members/${student.id}/role`], ['DELETE', `/admin/members/${admin.id}`], ['PUT', `/admin/members/${student.id}/courses/${course.id}`],
    ];
    for (const [method, path] of routes) {
      expect([path, (await student.api(method, path, method === 'GET' ? undefined : {})).status]).toEqual([path, 404]);
    }
  });
  it('não publica curso sem aula e dá endereço único a títulos iguais', async () => {
    const { data } = await admin.api<{ id: string }>('POST', '/admin/courses', courseInput);
    expect((await admin.api('PUT', `/admin/courses/${data.id}/status`, { status: 'published' })).status).toBe(400);
    expect((await admin.api<AdminCourse>('GET', `/admin/courses/${data.id}`)).data.slug).toMatch(/^curso-de-teste-\d+$/);
  });
  it('protege exclusões', async () => {
    expect((await admin.api('DELETE', `/admin/courses/${course.id}`)).status).toBe(409);
    expect((await admin.api('DELETE', `/admin/modules/${course.moduleId}`)).status).toBe(409);
    expect((await admin.api('DELETE', `/admin/members/${admin.id}`)).status).toBe(409);
    expect((await admin.api('PUT', `/admin/members/${admin.id}/role`, { role: 'member' })).status).toBe(409);
  });
  it('reordena aulas', async () => {
    const target = await createCourse(admin.api);
    await admin.api('POST', `/admin/lessons/${target.previewId}/move`, { direction: 'up' });
    await admin.api('POST', `/admin/lessons/${target.previewId}/move`, { direction: 'up' });
    const { data } = await admin.api<AdminCourse>('GET', `/admin/courses/${target.id}`);
    expect(data.modules[0]?.lessons.map((l) => l.id)).toEqual([target.previewId, target.lockedId]);
  });
  it('recusa vídeo desconhecido, capa sem https e e-mail repetido', async () => {
    expect((await admin.api('POST', `/admin/modules/${course.moduleId}/lessons`, { ...lessonInput, video: 'https://exemplo.com/v' })).status).toBe(400);
    expect((await admin.api('POST', '/admin/courses', { ...courseInput, coverUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await admin.api('POST', '/admin/members', { name: 'X', email: student.email })).status).toBe(409);
  });
  it('excluir pessoa derruba o acesso na hora', async () => {
    const person = await createMember();
    expect((await admin.api('DELETE', `/admin/members/${person.id}`)).status).toBe(200);
    expect((await person.api('GET', '/me')).status).toBe(401);
  });
});
