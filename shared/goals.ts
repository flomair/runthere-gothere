import { type RaceDistance, addDays, isIsoDate, mondayOf } from './training.js';

/** Goals across training, races and body weight. Weights are judged by weekly means, never by single days. */

export interface RaceGoal {
  /** Date of a race in the training plan. */
  date: string;
  targetS: number;
  /** A faster time to dream of. */
  dreamS?: number;
  note?: string;
}
export interface WeightMilestone {
  by: string;
  kg: number;
}
export interface Goals {
  races: RaceGoal[];
  weight: WeightMilestone[];
  /** Do not go below this weight. */
  floorKg?: number;
  updatedAt?: string;
}
/** One reading per day; id = date. */
export interface WeightEntry {
  id: string;
  kg: number;
}
export interface GoalsResponse {
  goals: Goals;
  weights: WeightEntry[];
}
export const NO_GOALS: Goals = { races: [], weight: [] };

/** Official distances, for the pace of a target time. */
export const OFFICIAL_KM: Record<RaceDistance, number> = { '5k': 5, '10k': 10, half: 21.0975, marathon: 42.195 };

export interface WeekMean {
  weekOf: string;
  kg: number;
  n: number;
}
export function weeklyMeans(list: WeightEntry[]): WeekMean[] {
  const m = new Map<string, number[]>();
  for (const w of list) m.set(mondayOf(w.id), [...(m.get(mondayOf(w.id)) ?? []), w.kg]);
  return [...m].map(([weekOf, v]) => ({ weekOf, kg: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10, n: v.length })).sort((a, b) => a.weekOf.localeCompare(b.weekOf));
}

export type WeightHint = 'too-fast' | 'below-floor' | null;
/** Losing more than 0.8 kg between two well-measured weeks, or being below the floor, calls for eating more. The first week's drop is mostly water. */
export function weightHint(means: WeekMean[], floorKg?: number): WeightHint {
  const last = means.at(-1);
  if (!last) return null;
  if (floorKg !== undefined && last.kg < floorKg) return 'below-floor';
  const prev = means.find((w) => w.weekOf === addDays(last.weekOf, -7));
  return means.length > 2 && prev && prev.n >= 3 && last.n >= 3 && prev.kg - last.kg > 0.8 ? 'too-fast' : null;
}

/** The milestone that is due next; the last one once all dates have passed. */
export const nextMilestone = (list: WeightMilestone[], today: string) => list.find((m) => m.by >= today) ?? list.at(-1);

const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const kgOk = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 35 && x <= 250;
const secOk = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 600 && x <= 36_000;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function parseGoals(x: unknown, now: string): Goals | string {
  const b = obj(x);
  if (!Array.isArray(b.races) || b.races.length > 6 || !Array.isArray(b.weight) || b.weight.length > 8) return 'races (max 6) and weight (max 8) must be lists';
  const races: RaceGoal[] = [];
  for (const r of b.races.map(obj)) {
    if (!isIsoDate(r.date) || !secOk(r.targetS)) return 'each race goal needs a date and targetS (600–36000 seconds)';
    if (r.dreamS !== undefined && r.dreamS !== null && (!secOk(r.dreamS) || r.dreamS >= r.targetS)) return 'dreamS must be faster than targetS';
    races.push({ date: r.date, targetS: r.targetS, dreamS: secOk(r.dreamS) ? r.dreamS : undefined, note: typeof r.note === 'string' && r.note.trim() ? r.note.trim().slice(0, 200) : undefined });
  }
  const weight: WeightMilestone[] = [];
  for (const w of b.weight.map(obj)) {
    if (!isIsoDate(w.by) || !kgOk(w.kg)) return 'each weight goal needs a date (by) and kg (35–250)';
    weight.push({ by: w.by, kg: r1(w.kg) });
  }
  weight.sort((a, c) => a.by.localeCompare(c.by));
  if (b.floorKg !== undefined && b.floorKg !== null && !kgOk(b.floorKg)) return 'floorKg must be 35–250';
  const floorKg = kgOk(b.floorKg) ? r1(b.floorKg) : undefined;
  if (floorKg !== undefined && weight.some((w) => w.kg < floorKg)) return 'a weight goal is below the lower limit';
  return { races: races.sort((a, c) => a.date.localeCompare(c.date)), weight, floorKg, updatedAt: now };
}

export function parseWeight(x: unknown, today: string): WeightEntry | string {
  const b = obj(x);
  if (!isIsoDate(b.date) || b.date > addDays(today, 1)) return 'date must be today or earlier';
  if (!kgOk(b.kg)) return 'kg must be 35–250';
  return { id: b.date, kg: r1(b.kg) };
}

const MONTHS = ['jan', 'feb', 'mär|mar', 'apr', 'mai|may', 'jun', 'jul', 'aug', 'sep', 'okt|oct', 'nov', 'dez|dec'];
/**
 * What a Shortcut sends: "88,4 kg" or 88.4, and a date as ISO text or the way the iPhone writes it
 * ("31.12.2026, 07:12", "31. Dez. 2026 um 07:12"). No date means today.
 */
export function parseScale(kg: unknown, date: unknown, today: string): { kg: number; date: string } | string {
  const n = typeof kg === 'number' ? kg : Number(/^\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?\s*$/i.exec(String(kg ?? ''))?.[1]?.replace(',', '.') ?? NaN);
  if (!Number.isFinite(n)) return 'kg must be a number';
  const text = typeof date === 'string' ? date.trim() : '';
  if (!text) return { kg: n, date: today };
  let d = text.slice(0, 10);
  const num = /^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}|\d{2})\b/.exec(text);
  const word = /(\d{1,2})\.?\s+(\p{L}+)\.?\s+(\d{4})/u.exec(text);
  const iso = (y: string, m: number, day: string) => `${y.length === 2 ? `20${y}` : y}-${String(m).padStart(2, '0')}-${day.padStart(2, '0')}`;
  if (num) d = iso(num[3], Number(num[2]), num[1]);
  else if (word) d = iso(word[3], MONTHS.findIndex((m) => new RegExp(`^(${m})`, 'i').test(word[2])) + 1, word[1]);
  return isIsoDate(d) ? { kg: n, date: d } : 'date is not readable';
}
