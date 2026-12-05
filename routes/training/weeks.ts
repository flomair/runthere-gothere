import { authed } from '../../server/access.js';
import { HttpError, json } from '../../server/http.js';
import { repo } from '../../server/repo.js';
import { loadWeeks } from '../../server/training.js';
import { daysBetween, isIsoDate } from '../../shared/training.js';

/** GET ?from=YYYY-MM-DD&to=YYYY-MM-DD – up to 16 weeks with sessions, changes, feedback, notes and Strava runs. */
export const GET = authed(async (req, user) => {
  const url = new URL(req.url);
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to') ?? from;
  if (!isIsoDate(from) || !isIsoDate(to) || to < from || daysBetween(from, to) > 16 * 7) throw new HttpError(400, 'from/to: dates, at most 16 weeks apart');
  const plan = await repo.getTrainingPlan(user.uid);
  if (!plan) throw new HttpError(404, 'no training plan');
  return json({ weeks: await loadWeeks(user.uid, plan, from, to) }, { headers: { 'Cache-Control': 'no-store' } });
}, { apiToken: true });
