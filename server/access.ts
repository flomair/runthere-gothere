import { createHash } from 'node:crypto';
import { HttpError, handle } from './http.js';
import { verifyIdToken } from './firebase.js';
import { repo } from './repo.js';

export interface User {
  uid: string;
  email: string;
  name?: string;
  picture?: string;
  isAdmin: boolean;
  /** Set when signed in with an API key: what the key may open. */
  scope?: string;
}

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '').split(/[,\s;]+/).filter(Boolean).map(normalizeEmail);
}

export const API_TOKEN_PREFIX = 'rtgt_';
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

/** true: any coach key; otherwise only keys that include this area. A weight key opens the scale route and nothing else. */
export type ApiAccess = boolean | 'nutrition' | 'goals' | 'weight';
export const hasArea = (scope: string | undefined, area: 'nutrition' | 'goals') => (scope ?? 'training nutrition goals').split(' ').includes(area);

/**
 * Verifies the Firebase ID token (Authorization: Bearer …) and checks the allowlist.
 * With allowApiToken, a personal API key (rtgt_…) is accepted too; keys only work on routes that opt in.
 * 401 = not signed in, 403 = signed in but not allowed.
 */
export async function requireUser(req: Request, allowApiToken: ApiAccess = false): Promise<User> {
  const header = req.headers.get('authorization') ?? '';
  const token = /^Bearer\s+(.+)$/i.exec(header)?.[1];
  if (!token) throw new HttpError(401, 'Please sign in');
  if (token.startsWith(API_TOKEN_PREFIX)) {
    if (!allowApiToken) throw new HttpError(403, 'API keys only work for the training, nutrition and goals routes');
    const hash = hashToken(token);
    const k = await repo.getApiToken(hash);
    if (!k) throw new HttpError(401, 'Unknown or revoked API key');
    if ((k.scope === 'weight') !== (allowApiToken === 'weight')) throw new HttpError(403, k.scope === 'weight' ? 'This key can only send weight readings' : 'This is not a weight key. Create one under Goals, Weight, Connect scale.');
    if (allowApiToken !== true && allowApiToken !== 'weight' && !hasArea(k.scope, allowApiToken)) throw new HttpError(403, `This key does not include ${allowApiToken}. Create a new one (or reconnect Claude) to add it.`);
    const isAdmin = adminEmails().includes(k.email);
    if (!isAdmin && !(await repo.isAllowed(k.email))) throw new HttpError(403, `not_allowed: ${k.email}`);
    await repo.touchApiToken(hash, new Date().toISOString());
    return { uid: k.uid, email: k.email, isAdmin, scope: k.scope };
  }
  let t;
  try {
    t = await verifyIdToken(token);
  } catch {
    throw new HttpError(401, 'Your sign-in expired. Please sign in again.');
  }
  if (!t.email || !t.emailVerified) throw new HttpError(403, 'not_allowed: a verified Google email is required');
  const email = normalizeEmail(t.email);
  const isAdmin = adminEmails().includes(email);
  if (!isAdmin && !(await repo.isAllowed(email))) throw new HttpError(403, `not_allowed: ${email}`);
  return { uid: t.uid, email, name: t.name, picture: t.picture, isAdmin };
}

/** Like `handle`, but only for signed-in, allowlisted users. apiToken: personal API keys are accepted too. */
export function authed(fn: (req: Request, user: User) => Promise<Response>, opts: { apiToken?: ApiAccess } = {}) {
  return handle(async (req) => fn(req, await requireUser(req, opts.apiToken)));
}

/** Only for admins (ADMIN_EMAILS). */
export function adminOnly(fn: (req: Request, user: User) => Promise<Response>) {
  return authed(async (req, user) => {
    if (!user.isAdmin) throw new HttpError(403, 'Admins only');
    return fn(req, user);
  });
}
