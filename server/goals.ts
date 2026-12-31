import { type Goals, type GoalsResponse, NO_GOALS, parseGoals, parseScale, parseWeight } from '../shared/goals.js';
import { isIsoDate } from '../shared/training.js';
import { HttpError } from './http.js';
import { berlinToday } from './morning.js';
import { repo } from './repo.js';
import { localToday } from './training.js';

const ok = <T>(x: T | string): T => {
  if (typeof x === 'string') throw new HttpError(400, x);
  return x;
};

export async function goalsResponse(uid: string): Promise<GoalsResponse> {
  const [g, weights] = await Promise.all([repo.getNutrition(uid, 'goals', 'me'), repo.listNutrition(uid, 'weights')]);
  return { goals: g ? { races: g.races, weight: g.weight, floorKg: g.floorKg, updatedAt: g.updatedAt } : NO_GOALS, weights: weights.sort((a, b) => a.id.localeCompare(b.id)) };
}
export async function saveGoals(uid: string, b: unknown): Promise<Goals> {
  const g = ok(parseGoals(b, new Date().toISOString()));
  await repo.putNutrition(uid, 'goals', { ...g, id: 'me' });
  return g;
}
/** One reading per day; a second one replaces the first. */
export async function logWeight(uid: string, b: unknown) {
  const w = ok(parseWeight(b, localToday(null)));
  await repo.putNutrition(uid, 'weights', w);
  return w;
}
/** From the scale: only fills an empty day, so an evening reading never replaces the morning one. */
export async function logScaleWeight(uid: string, kg: unknown, date: unknown) {
  const today = berlinToday();
  const w = ok(parseWeight(ok(parseScale(kg, date, today)), today));
  const before = (await repo.listNutrition(uid, 'weights')).find((x) => x.id === w.id);
  if (!before) await repo.putNutrition(uid, 'weights', w);
  return { saved: !before, date: w.id, kg: (before ?? w).kg };
}
export async function deleteWeight(uid: string, date: unknown) {
  if (!isIsoDate(date)) throw new HttpError(400, 'date is required');
  await repo.deleteNutrition(uid, 'weights', date);
}
