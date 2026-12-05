import { authed } from '../server/access.js';
import { HttpError, json, readJson } from '../server/http.js';
import { repo } from '../server/repo.js';
import { localToday, trainingResponse } from '../server/training.js';
import { type PlanInput, validatePlan } from '../shared/training.js';

const noStore = { headers: { 'Cache-Control': 'no-store' } };

/** GET ?today=YYYY-MM-DD&week=YYYY-MM-DD – the plan, the season skeleton and one week (default: this week). Without a plan: suggested starting values. */
export const GET = authed(async (req, user) => {
  const url = new URL(req.url);
  const today = localToday(url.searchParams.get('today'));
  return json(await trainingResponse(user.uid, today, url.searchParams.get('week')), noStore);
}, { apiToken: true });

/** PUT { races, blackouts, startKm, startLongKm, today } – create or change the plan. */
export const PUT = authed(async (req, user) => {
  const b = await readJson<PlanInput & { today?: string }>(req);
  const today = localToday(b.today ?? null);
  const plan = validatePlan(b, today, await repo.getTrainingPlan(user.uid));
  if (typeof plan === 'string') throw new HttpError(400, plan);
  await repo.putTrainingPlan(user.uid, plan);
  return json(await trainingResponse(user.uid, today, null), noStore);
}, { apiToken: true });

/** DELETE – remove the plan (session changes stay, they are keyed by date). */
export const DELETE = authed(async (_req, user) => {
  await repo.deleteTrainingPlan(user.uid);
  return json({ ok: true });
});
