import { randomBytes } from 'node:crypto';
import { API_TOKEN_PREFIX, authed, hashToken } from '../server/access.js';
import { HttpError, json, readJson } from '../server/http.js';
import { repo } from '../server/repo.js';

const MAX = 5;
const view = (t: Awaited<ReturnType<typeof repo.listApiTokens>>[number]) => ({ id: t.hash, label: t.label, prefix: t.prefix, scope: t.scope, createdAt: t.createdAt, lastUsedAt: t.lastUsedAt ?? null });

/** GET – your API keys (without the keys themselves). Only with a normal sign-in, never with a key. */
export const GET = authed(async (_req, user) => {
  const list = await repo.listApiTokens(user.uid);
  return json({ tokens: list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(view) }, { headers: { 'Cache-Control': 'no-store' } });
});

/** POST { label, scope? } – a new key; scope 'weight' may only send weight readings and replaces an earlier one. The key is in this response only. */
export const POST = authed(async (req, user) => {
  const b = await readJson<{ label?: unknown; scope?: unknown }>(req);
  const label = typeof b.label === 'string' && b.label.trim() ? b.label.trim().slice(0, 60) : 'API key';
  const weight = b.scope === 'weight';
  const all = await repo.listApiTokens(user.uid);
  const old = weight ? all.filter((k) => k.scope === 'weight') : [];
  if (all.length - old.length >= MAX) throw new HttpError(400, `At most ${MAX} keys. Revoke one first.`);
  const token = `${API_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
  const rec = { hash: hashToken(token), uid: user.uid, email: user.email, label, prefix: token.slice(0, 10), scope: weight ? ('weight' as const) : ('training nutrition goals' as const), createdAt: new Date().toISOString() };
  await repo.putApiToken(rec);
  await Promise.all(old.map((k) => repo.deleteApiToken(k.hash)));
  return json({ token, key: view(rec) }, { headers: { 'Cache-Control': 'no-store' } });
});

/** DELETE ?id=… – revoke a key at once. */
export const DELETE = authed(async (req, user) => {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const t = id ? await repo.getApiToken(id) : null;
  if (!t || t.uid !== user.uid) throw new HttpError(404, 'key not found');
  await repo.deleteApiToken(id);
  return json({ ok: true });
});
