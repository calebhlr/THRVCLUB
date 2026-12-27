import type { Context } from 'hono';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { z } from 'zod';
import type { Member } from '../shared/types';
import { type AppEnv, fail, log, readBody } from './http';

const SESSION_DAYS = 30;
const INVITE_DAYS = 7;
const DAY = 86_400_000;
/**
 * Baixo de propósito: o plano grátis do Workers dá 10 ms de CPU por requisição.
 * A defesa contra vazamento do banco vem do AUTH_SECRET, que entra no cálculo e não fica no banco.
 */
const ITERATIONS = 25_000;

const encoder = new TextEncoder();
const toHex = (bytes: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));

const randomToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));
const hashToken = async (token: string) => toHex(await crypto.subtle.digest('SHA-256', encoder.encode(token)));

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number, secret: string) {
  if (!secret) throw new Error('AUTH_SECRET não configurado');
  const pepper = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mixed = await crypto.subtle.sign('HMAC', pepper, encoder.encode(password.normalize('NFKC')));
  const key = await crypto.subtle.importKey('raw', mixed, 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

export async function hashPassword(password: string, secret: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${ITERATIONS}$${toHex(salt)}$${toHex(await derive(password, salt, ITERATIONS, secret))}`;
}

export async function verifyPassword(password: string, stored: string | null, secret: string) {
  // Sem senha cadastrada, faz o mesmo cálculo para o tempo de resposta não revelar quem tem conta.
  const [iterations, salt, hash] = (stored ?? `${ITERATIONS}$${'00'.repeat(16)}$${'00'.repeat(32)}`).split('$');
  const actual = await derive(password, fromHex(salt ?? ''), Number(iterations), secret);
  const expected = fromHex(hash ?? '');
  return expected.byteLength === actual.byteLength && crypto.subtle.timingSafeEqual(actual, expected) && stored !== null;
}

const cookieName = (c: Context) => (new URL(c.req.url).protocol === 'https:' ? '__Host-thrv' : 'thrv');

async function startSession(c: Context<AppEnv>, memberId: string) {
  const token = randomToken();
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    c.env.DB.prepare('INSERT INTO sessions (token_hash, member_id, expires_at) VALUES (?, ?, ?)')
      .bind(await hashToken(token), memberId, now + SESSION_DAYS * DAY),
  ]);
  setCookie(c, cookieName(c), token, {
    httpOnly: true, sameSite: 'Lax', path: '/', maxAge: SESSION_DAYS * 86_400,
    secure: new URL(c.req.url).protocol === 'https:',
  });
}

/** Cria (ou substitui) o convite. Serve para o primeiro acesso e para trocar a senha. */
export async function createInvite(db: D1Database, memberId: string) {
  const token = randomToken();
  await db.prepare('INSERT OR REPLACE INTO invites (member_id, token_hash, expires_at) VALUES (?, ?, ?)')
    .bind(memberId, await hashToken(token), Date.now() + INVITE_DAYS * DAY).run();
  return token;
}

async function readSession(c: Context<AppEnv>): Promise<Member | null> {
  const token = getCookie(c, cookieName(c));
  return token
    ? c.env.DB.prepare(
        'SELECT m.id, m.email, m.name, m.role FROM sessions s JOIN members m ON m.id = s.member_id WHERE s.token_hash = ? AND s.expires_at > ?',
      ).bind(await hashToken(token), Date.now()).first<Member>()
    : null;
}

export const requireMember = createMiddleware<AppEnv>(async (c, next) => {
  const member = await readSession(c);
  if (!member) return fail(401, 'Entre para continuar.');
  c.set('member', member);
  await next();
});

export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  if (c.get('member').role !== 'admin') return fail(404, 'Página não encontrada.');
  await next();
});

const limit = async (c: Context<AppEnv>, key: string) => {
  const { success } = await c.env.LOGIN_LIMIT.limit({ key });
  if (!success) fail(429, 'Muitas tentativas. Espere um minuto e tente de novo.');
};

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().max(128),
});
const tokenSchema = z.object({ token: z.string().regex(/^[0-9a-f]{64}$/, 'Este convite não é válido.') });
const acceptSchema = tokenSchema.extend({
  password: z.string().min(8, 'Use uma senha com pelo menos 8 caracteres.').max(128, 'Use uma senha com até 128 caracteres.'),
});

const findInvite = async (db: D1Database, token: string) =>
  db.prepare(
    'SELECT m.id, m.name, m.email FROM invites i JOIN members m ON m.id = i.member_id WHERE i.token_hash = ? AND i.expires_at > ?',
  ).bind(await hashToken(token), Date.now()).first<{ id: string; name: string; email: string }>();

const EXPIRED = 'Este convite expirou ou já foi usado. Peça um novo link.';

export const authRoutes = new Hono<AppEnv>()
  .get('/session', async (c) => c.json({ member: await readSession(c) }))
  .post('/login', async (c) => {
    const { email, password } = await readBody(c, loginSchema);
    await limit(c, `ip:${c.req.header('cf-connecting-ip') ?? 'local'}`);
    await limit(c, `email:${email}`);
    const row = await c.env.DB.prepare('SELECT id, password_hash FROM members WHERE email = ?')
      .bind(email).first<{ id: string; password_hash: string | null }>();
    const valid = await verifyPassword(password, row?.password_hash ?? null, c.env.AUTH_SECRET);
    if (!row || !valid) return fail(401, 'E-mail ou senha incorretos.');
    await startSession(c, row.id);
    log('login', { memberId: row.id });
    return c.json({ ok: true });
  })
  .post('/logout', async (c) => {
    const token = getCookie(c, cookieName(c));
    if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashToken(token)).run();
    deleteCookie(c, cookieName(c), { path: '/', secure: new URL(c.req.url).protocol === 'https:' });
    return c.json({ ok: true });
  })
  .post('/invite/check', async (c) => {
    const { token } = await readBody(c, tokenSchema);
    const invite = await findInvite(c.env.DB, token);
    if (!invite) return fail(404, EXPIRED);
    return c.json({ name: invite.name, email: invite.email });
  })
  .post('/invite/accept', async (c) => {
    const { token, password } = await readBody(c, acceptSchema);
    const invite = await findInvite(c.env.DB, token);
    if (!invite) return fail(404, EXPIRED);
    const passwordHash = await hashPassword(password, c.env.AUTH_SECRET);
    // O DELETE ... RETURNING garante uso único mesmo com dois envios ao mesmo tempo.
    const used = await c.env.DB.prepare('DELETE FROM invites WHERE token_hash = ? RETURNING member_id')
      .bind(await hashToken(token)).first();
    if (!used) return fail(404, EXPIRED);
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE members SET password_hash = ? WHERE id = ?').bind(passwordHash, invite.id),
      c.env.DB.prepare('DELETE FROM sessions WHERE member_id = ?').bind(invite.id),
    ]);
    await startSession(c, invite.id);
    log('invite_accepted', { memberId: invite.id });
    return c.json({ ok: true });
  });
