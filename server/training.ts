import { type PlanSuggestion, type RaceDistance, type TrainingPlan, type TrainingResponse, type TrainingRace, type TrainingWeek, RUN_SPORTS, addDays, buildSeason, buildWeek, daysBetween, isIsoDate, mondayOf } from '../shared/training.js';
import { repo } from './repo.js';

/**
 * The runner's local date. The client sends it (the server runs in UTC); anything implausible
 * falls back to the server's date.
 */
export function localToday(param: string | null): string {
  const utc = new Date().toISOString().slice(0, 10);
  return isIsoDate(param) && Math.abs(daysBetween(utc, param)) <= 1 ? param : utc;
}

/** One week with the runner's changes and Strava runs. */
export async function loadWeek(uid: string, plan: TrainingPlan, weekOf: string): Promise<TrainingWeek> {
  const [overrides, acts] = await Promise.all([
    repo.listSessionOverrides(uid, weekOf, weekOf),
    // stored start dates are UTC; a day of margin covers every time zone, buildWeek filters by local date
    repo.listActivities(uid, `${addDays(weekOf, -1)}T00:00:00Z`),
  ]);
  return buildWeek(plan, weekOf, overrides, acts);
}

const guessDistance = (name: string): RaceDistance | null =>
  /half|halb|semi|21/i.test(name) ? 'half' : /marathon|42/i.test(name) ? 'marathon' : /10\s?k|10\s?km/i.test(name) ? '10k' : /5\s?k|5\s?km/i.test(name) ? '5k' : null;

/** Starting values for a new plan: recent weekly km and longest run from Strava, races from journey events. */
export async function suggestPlan(uid: string, today: string): Promise<PlanSuggestion> {
  const since = addDays(mondayOf(today), -28);
  const [acts, journeys] = await Promise.all([repo.listActivities(uid, `${since}T00:00:00Z`), repo.listJourneys(uid)]);
  const runs = acts.filter((a) => RUN_SPORTS.includes(a.sportType) && a.startDateLocal.slice(0, 10) >= since && a.startDateLocal.slice(0, 10) < mondayOf(today));
  const km = runs.reduce((n, a) => n + a.distanceM, 0) / 1000 / 4;
  const longest = runs.reduce((n, a) => Math.max(n, a.distanceM), 0) / 1000;
  const races: TrainingRace[] = [];
  for (const j of journeys) {
    const e = j.event;
    if (!e || !isIsoDate(e.date) || e.date <= today || races.some((r) => r.date === e.date)) continue;
    races.push({ name: e.name, date: e.date, distance: guessDistance(e.name) ?? 'half' });
  }
  races.sort((a, b) => a.date.localeCompare(b.date));
  return { startKm: Math.round(km), startLongKm: Math.round(longest), races: races.slice(0, 4) };
}

/** Several weeks at once (for planning and review), with one activity query. */
export async function loadWeeks(uid: string, plan: TrainingPlan, from: string, to: string): Promise<TrainingWeek[]> {
  const first = mondayOf(from);
  const last = mondayOf(to);
  const [overrides, acts] = await Promise.all([repo.listSessionOverrides(uid, first, last), repo.listActivities(uid, `${addDays(first, -1)}T00:00:00Z`)]);
  const out: TrainingWeek[] = [];
  for (let w = first; w <= last; w = addDays(w, 7)) out.push(buildWeek(plan, w, overrides.filter((o) => o.weekOf === w), acts));
  return out;
}

export async function trainingResponse(uid: string, today: string, week: string | null): Promise<TrainingResponse> {
  const plan = await repo.getTrainingPlan(uid);
  if (!plan) return { plan: null, season: [], week: null, today, suggestion: await suggestPlan(uid, today) };
  const weekOf = mondayOf(isIsoDate(week) ? week : today);
  const [weekData, ahead] = await Promise.all([loadWeek(uid, plan, weekOf), loadWeeks(uid, plan, today, addDays(today, 13))]);
  const upcoming = ahead
    .flatMap((w) => w.sessions)
    .filter((s) => s.date >= today && s.date <= addDays(today, 13) && s.status === 'planned' && s.kind !== 'mobility')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);
  return { plan, season: buildSeason(plan), week: weekData, today, upcoming };
}

