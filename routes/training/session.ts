import { authed } from '../../server/access.js';
import { json, readJson } from '../../server/http.js';
import { type SessionPatchBody, addSession, patchSession } from '../../server/training-actions.js';

const noStore = { headers: { 'Cache-Control': 'no-store' } };

/**
 * PATCH – change one session: done/skipped, move within the week, tick exercises, log weights,
 * replace or remove it, write feedback, link a Strava route. Returns the updated week.
 */
export const PATCH = authed(async (req, user) => json({ week: await patchSession(user.uid, await readJson<SessionPatchBody>(req)) }, noStore), { apiToken: true });

/** POST { date, kind, type, title, details, blocks | km, minutes, exercises } – add a session to a day. Returns its id and the week. */
export const POST = authed(async (req, user) => json(await addSession(user.uid, await readJson<Record<string, unknown>>(req)), noStore), { apiToken: true });
