import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { z } from 'zod';
import type { Member } from '../shared/types';

export type AppEnv = { Bindings: Env; Variables: { member: Member } };

export const fail = (status: 400 | 401 | 403 | 404 | 409 | 429, message: string): never => {
  throw new HTTPException(status, { message });
};

export async function readBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const body: unknown = await c.req.json().catch(() => null);
  const result = schema.safeParse(body);
  if (!result.success) return fail(400, result.error.issues[0]?.message ?? 'Dados inválidos.');
  return result.data;
}

export const log = (event: string, data: Record<string, unknown> = {}) =>
  console.log(JSON.stringify({ tag: '[VideoLibrary]', event, ...data }));
