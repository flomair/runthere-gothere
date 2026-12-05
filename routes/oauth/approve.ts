import { authed } from '../../server/access.js';
import { HttpError, json, readJson } from '../../server/http.js';
import { openRequest, sealCode } from '../../server/oauth.js';

/** GET ?req=… – what is asking for access (for the consent page). Only with a normal sign-in. */
export const GET = authed(async (req) => {
  const r = openRequest(new URL(req.url).searchParams.get('req') ?? '');
  if (!r) throw new HttpError(400, 'This link has expired. Start connecting again in Claude.');
  return json({ client: r.c, redirectHost: new URL(r.r).host });
});

/** POST { req, allow } – the runner's answer; returns where to send the browser (back to Claude). */
export const POST = authed(async (req, user) => {
  const b = await readJson<{ req?: unknown; allow?: unknown }>(req);
  const r = typeof b.req === 'string' ? openRequest(b.req) : null;
  if (!r) throw new HttpError(400, 'This link has expired. Start connecting again in Claude.');
  const u = new URL(r.r);
  if (r.s) u.searchParams.set('state', r.s);
  if (b.allow !== true) {
    u.searchParams.set('error', 'access_denied');
    return json({ redirect: u.toString() });
  }
  u.searchParams.set('code', sealCode({ uid: user.uid, email: user.email, r: r.r, cc: r.cc, exp: Date.now() + 5 * 60_000 }));
  return json({ redirect: u.toString() });
});
