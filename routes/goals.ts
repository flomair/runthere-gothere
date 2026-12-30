import { authed } from '../server/access.js';
import { deleteWeight, goalsResponse, logWeight, saveGoals } from '../server/goals.js';
import { json, readJson } from '../server/http.js';

const noStore = { headers: { 'Cache-Control': 'no-store' } };

/** GET – race time goals, weight goals and weight readings. */
export const GET = authed(async (_req, user) => json(await goalsResponse(user.uid), noStore), { apiToken: 'goals' });
/** PUT { races: [{ date, targetS, dreamS?, note? }], weight: [{ by, kg }], floorKg? } */
export const PUT = authed(async (req, user) => json({ goals: await saveGoals(user.uid, await readJson(req)) }, noStore), { apiToken: 'goals' });
/** POST { date, kg } – today's weight. */
export const POST = authed(async (req, user) => json({ weight: await logWeight(user.uid, await readJson(req)) }, noStore), { apiToken: 'goals' });
/** DELETE ?date=… */
export const DELETE = authed(async (req, user) => {
  await deleteWeight(user.uid, new URL(req.url).searchParams.get('date'));
  return json({ ok: true });
}, { apiToken: 'goals' });
