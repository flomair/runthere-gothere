import { authed } from '../server/access.js';
import { json, readJson } from '../server/http.js';
import { repo } from '../server/repo.js';
import { savePlan } from '../server/training-actions.js';
import { localToday, trainingResponse } from '../server/training.js';
import type { PlanInput } from '../shared/training.js';

const noStore = { headers: { 'Cache-Control': 'no-store' } };

/** GET ?today=YYYY-MM-DD&week=YYYY-MM-DD – the plan, the season skeleton and one week (default: this week). Without a plan: suggested starting values. */
export const GET = authed(async (req, user) => {
  const url = new URL(req.url);
  const today = localToday(url.searchParams.get('today'));
  return json(await trainingResponse(user.uid, today, url.searchParams.get('week')), noStore);
}, { apiToken: true });

/** PUT { races, blackouts, startKm, startLongKm, ref10kS, today } – create or change the plan. */
export const PUT = authed(async (req, user) => json(await savePlan(user.uid, await readJson<PlanInput & { today?: string }>(req)), noStore), { apiToken: true });

/** DELETE – remove the plan (session changes stay, they are keyed by date). */
export const DELETE = authed(async (_req, user) => {
  await repo.deleteTrainingPlan(user.uid);
  return json({ ok: true });
});
