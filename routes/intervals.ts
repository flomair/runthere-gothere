import { authed } from '../server/access.js';
import { json, readJson } from '../server/http.js';
import { deleteIntervals, saveIntervals, syncIntervals } from '../server/intervals.js';
import { repo } from '../server/repo.js';

const noStore = { headers: { 'Cache-Control': 'no-store' } };

/** GET – Intervals.icu connection state (never the key). */
export const GET = authed(async (_req, user) => {
  const u = await repo.getUser(user.uid);
  return json({ intervals: u?.intervals ?? null }, noStore);
}, { apiToken: true });

/** PUT { key, athleteId } – test and store the key (encrypted), then send the next two weeks. Only with a normal sign-in. */
export const PUT = authed(async (req, user) => {
  const b = await readJson<{ key?: unknown; athleteId?: unknown }>(req);
  const r = await saveIntervals(user.uid, typeof b.key === 'string' ? b.key : '', typeof b.athleteId === 'string' ? b.athleteId : undefined);
  const sync = await syncIntervals(user.uid).catch((e: Error) => ({ error: e.message }));
  return json({ ok: true, name: r.name, sync, intervals: (await repo.getUser(user.uid))?.intervals ?? null }, noStore);
});

/** DELETE – forget the key (workouts already on Intervals.icu stay). */
export const DELETE = authed(async (_req, user) => {
  await deleteIntervals(user.uid);
  return json({ ok: true });
});
