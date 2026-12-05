import { authed } from '../../server/access.js';
import { HttpError, json } from '../../server/http.js';
import { syncIntervals } from '../../server/intervals.js';
import { repo } from '../../server/repo.js';

/** POST – send the next two weeks to Intervals.icu now. */
export const POST = authed(async (_req, user) => {
  const r = await syncIntervals(user.uid);
  if (!r) throw new HttpError(409, 'Connect Intervals.icu and create a plan first');
  return json({ sync: r, intervals: (await repo.getUser(user.uid))?.intervals ?? null }, { headers: { 'Cache-Control': 'no-store' } });
}, { apiToken: true });
