import { authed } from '../server/access.js';
import { json, readJson } from '../server/http.js';
import { nutritionResponse, saveSettings } from '../server/nutrition.js';
import { localToday } from '../server/training.js';
import { isIsoDate } from '../shared/training.js';

const noStore = { headers: { 'Cache-Control': 'no-store' } };

/** GET ?today=YYYY-MM-DD&week=YYYY-MM-DD – settings, foods, recipes and one week of meals with day targets. */
export const GET = authed(async (req, user) => {
  const q = new URL(req.url).searchParams;
  const week = q.get('week');
  return json(await nutritionResponse(user.uid, isIsoDate(week) ? week : localToday(q.get('today'))), noStore);
}, { apiToken: 'nutrition' });

/** PUT { people, kcal: { rest, run, long }, protein, fat } – the household and the owner's daily targets. */
export const PUT = authed(async (req, user) => json({ settings: await saveSettings(user.uid, await readJson(req)) }, noStore), { apiToken: 'nutrition' });
