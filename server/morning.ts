import { allRecipes, mondayOf } from '../shared/nutrition.js';
import type { Txt } from '../shared/training.js';
import { DE } from '../src/lib/i18n-de.js';
import { type PushMessage, notify } from './push.js';
import { repo } from './repo.js';
import { loadWeek } from './training.js';

/** The calendar day in Germany; the job runs in UTC. */
export const berlinToday = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(now);

const text = (x: Txt, de: boolean) => ((de && DE[x.en]) || x.en).replace(/\{(\w+)\}/g, (m, k: string) => String(x.vars?.[k] ?? m));

/** Today's open sessions and dinner in two lines; null when nothing is planned. */
export async function morningMessage(uid: string, today: string, de: boolean): Promise<PushMessage | null> {
  const [plan, meals, recipes] = await Promise.all([repo.getTrainingPlan(uid), repo.listMeals(uid, today, today), repo.listNutrition(uid, 'recipes')]);
  const all = plan ? (await loadWeek(uid, plan, mondayOf(today))).sessions.filter((s) => s.date === today) : [];
  const open = all.filter((s) => s.status === 'planned');
  const km = (n: number) => `${n.toLocaleString(de ? 'de-DE' : 'en-GB', { maximumFractionDigits: 1 })} km`;
  // a run already has its distance in the title now and then
  const name = (s: (typeof open)[number]) => {
    const title = text(s.title, de);
    return s.km && !/\d\s?km/.test(title) ? `${title}, ${km(s.km)}` : title;
  };
  const main = open.filter((s) => s.kind !== 'mobility');
  const dinnerMeal = meals.find((m) => m.slot === 'dinner' && m.recipeId);
  const dinner = dinnerMeal && allRecipes(recipes).find((r) => r.id === dinnerMeal.recipeId)?.name;
  if (!open.length && !dinner) return null;
  const [first, ...rest] = main.length ? main : open;
  const title = first ? `${de ? 'Heute' : 'Today'}: ${name(first)}` : all.length ? (de ? 'Heute: Training ist geschafft' : 'Today: training is done') : de ? 'Heute ist Ruhetag' : 'Rest day today';
  return { title, body: [...rest.map(name), dinner && `${de ? 'Abendessen' : 'Dinner'}: ${dinner}`].filter(Boolean).join(' · '), url: '/#/today', tag: 'morning' };
}

/** Sends the morning notification to everyone who has notifications on and did not switch this one off. */
export async function sendMorning(today = berlinToday()): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const started = Date.now();
  for (const u of await repo.listUsers()) {
    if (!u.pushTokens?.length || u.morningPush === false) continue;
    if (Date.now() - started > 45_000) break;
    try {
      const msg = await morningMessage(u.uid, today, u.pushLang === 'de');
      out[u.uid] = msg ? `${await notify(u.uid, msg)} sent` : 'nothing planned';
    } catch (e) {
      out[u.uid] = `error: ${e instanceof Error ? e.message : e}`;
    }
  }
  return out;
}
