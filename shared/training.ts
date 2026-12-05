import type { WorkoutType } from './types.js';

/**
 * Training planner: a rule-based season skeleton (phases and weekly volume between races) and the
 * sessions of each week (runs, home strength, mobility). Everything here is pure and deterministic,
 * so the server can regenerate any week from the stored plan; only the runner's changes (done,
 * skipped, moved, ticked exercises) are stored, as overrides keyed by session id.
 *
 * Texts are English templates with {placeholders}; the client translates them with t().
 */

export type RaceDistance = '5k' | '10k' | 'half' | 'marathon';
export const RACE_DISTANCES: RaceDistance[] = ['5k', '10k', 'half', 'marathon'];
export const RACE_KM: Record<RaceDistance, number> = { '5k': 5, '10k': 10, half: 21.1, marathon: 42.2 };

export interface TrainingRace {
  name: string;
  date: string; // YYYY-MM-DD, local
  distance: RaceDistance;
}

/** A stretch with little time to train (holidays): maintenance weeks, the build resumes after. */
export interface TrainingBlackout {
  from: string;
  to: string;
  label?: string;
}

export interface TrainingPlan {
  races: TrainingRace[];
  blackouts: TrainingBlackout[];
  /** Monday of the first planned week. */
  startDate: string;
  /** Weekly km the runner can do now, and their current longest comfortable run. */
  startKm: number;
  startLongKm: number;
  createdAt: string;
  updatedAt: string;
}

export type Phase = 'return' | 'base' | 'specific' | 'taper' | 'race' | 'recovery' | 'holiday' | 'maintain';

export interface SeasonWeek {
  weekOf: string;
  phase: Phase;
  km: number;
  longKm: number;
  deload: boolean;
  /** The race this week works towards (or is), and the weeks left until its race week. */
  race?: TrainingRace;
  weeksToRace?: number;
}

/** An English UI template plus its values, translated on the client with t(en, vars). */
export interface Txt {
  en: string;
  vars?: Record<string, string | number>;
}

export type SessionKind = 'run' | 'race' | 'strength' | 'mobility';
export type SessionType = WorkoutType | 'race' | 'strength' | 'mobility';

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: Txt;
  /** Done with dumbbells: the runner can log the weight. */
  weighted?: boolean;
  cue: string;
}

export interface PlannedSession {
  id: string;
  weekOf: string;
  date: string;
  kind: SessionKind;
  type: SessionType;
  title: Txt;
  details: Txt[];
  km?: number;
  minutes?: number;
  exercises?: Exercise[];
}

export type SessionStatus = 'planned' | 'done' | 'skipped';

export interface SessionOverride {
  id: string;
  weekOf: string;
  /** Moved to another day of the same week. */
  date?: string;
  status?: 'done' | 'skipped';
  /** Exercise ids ticked off. */
  done?: string[];
  /** kg per exercise id. */
  weights?: Record<string, number>;
  updatedAt: string;
}

export interface ActualRun {
  km: number;
  movingTimeS: number;
  activityIds: number[];
  names: string[];
}

export interface TrainingSession extends PlannedSession {
  status: SessionStatus;
  /** The planned date when the runner moved it. */
  movedFrom?: string;
  /** Strava runs on the session's day. */
  actual?: ActualRun;
  doneExercises: string[];
  weights: Record<string, number>;
}

export interface TrainingWeek {
  weekOf: string;
  season: SeasonWeek | null;
  sessions: TrainingSession[];
  /** Runs on days without a planned run. */
  extras: (ActualRun & { date: string })[];
  plannedKm: number;
  actualKm: number;
}

/** Starting values for a new plan, from Strava and journey events. */
export interface PlanSuggestion {
  startKm: number;
  startLongKm: number;
  races: TrainingRace[];
}

/** GET/PUT /api/training */
export interface TrainingResponse {
  plan: TrainingPlan | null;
  season: SeasonWeek[];
  week: TrainingWeek | null;
  today: string;
  suggestion?: PlanSuggestion;
}

// ---- dates (YYYY-MM-DD, calendar arithmetic in UTC so time zones never shift a day) ----

const DAY = 86_400_000;
export const isIsoDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(ms(d) + n * DAY);
/** Monday of the week containing d. */
export const mondayOf = (d: string) => addDays(d, -((new Date(ms(d)).getUTCDay() + 6) % 7));
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);
const weeksBetween = (a: string, b: string) => Math.round(daysBetween(mondayOf(a), mondayOf(b)) / 7);

// ---- the season skeleton ----

/** Highest weekly km and longest run for a 4-run week, per goal distance. */
const PEAK_KM: Record<RaceDistance, number> = { '5k': 30, '10k': 32, half: 40, marathon: 55 };
const LONG_CAP: Record<RaceDistance, number> = { '5k': 12, '10k': 15, half: 21, marathon: 34 };
/** Largest share of the week in the long run (marathon training leans on it). */
const LONG_SHARE: Record<RaceDistance, number> = { '5k': 0.4, '10k': 0.45, half: 0.5, marathon: 0.62 };
/** Weeks of taper including race week, recovery weeks after, and weeks of race-specific work before the taper. */
const TAPER: Record<RaceDistance, number> = { '5k': 1, '10k': 1, half: 2, marathon: 3 };
const RECOVERY: Record<RaceDistance, number> = { '5k': 1, '10k': 1, half: 2, marathon: 3 };
const SPECIFIC: Record<RaceDistance, number> = { '5k': 4, '10k': 4, half: 6, marathon: 8 };
/** Share of peak volume in each taper week, race week last. */
const TAPER_FACTOR: Record<RaceDistance, number[]> = { '5k': [0.6], '10k': [0.6], half: [0.75, 0.5], marathon: [0.75, 0.6, 0.45] };
const RETURN_WEEKS = 4;
/** Every 4th build week is lighter. */
const DELOAD_EVERY = 4;
const MIN_EASY = 4;

const round = (n: number) => Math.round(n);
const half = (n: number) => Math.round(n * 2) / 2;

function holidayDays(weekOf: string, blackouts: TrainingBlackout[]): number {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekOf, i);
    if (blackouts.some((b) => d >= b.from && d <= b.to)) n++;
  }
  return n;
}

/** All weeks from the plan start through the last race week (plus one week to land). */
export function buildSeason(plan: TrainingPlan): SeasonWeek[] {
  const races = [...plan.races].sort((a, b) => a.date.localeCompare(b.date));
  if (!races.length) return [];
  const first = mondayOf(plan.startDate);
  const final = races[races.length - 1];
  const last = addDays(mondayOf(final.date), 7 * RECOVERY[final.distance]);
  const out: SeasonWeek[] = [];
  let level = Math.max(10, plan.startKm);
  let longLevel = Math.max(6, plan.startLongKm);
  let built = 0;
  let peak = level;
  let longPeak = longLevel;
  let weekNo = 0;
  let wasHoliday = false;

  for (let w = first; w <= last; w = addDays(w, 7), weekNo++) {
    const race = races.find((r) => mondayOf(r.date) >= w);
    const prev = [...races].reverse().find((r) => mondayOf(r.date) < w);
    const k = race ? weeksBetween(w, race.date) : undefined;
    const since = prev ? weeksBetween(prev.date, w) : Infinity;
    const toRace = race ? { race, weeksToRace: k } : {};

    if (prev && since <= RECOVERY[prev.distance]) {
      const f = since / (RECOVERY[prev.distance] + 1);
      out.push({ weekOf: w, phase: 'recovery', km: round(Math.max(12, peak * (0.2 + 0.35 * f))), longKm: half(Math.max(5, longPeak * (0.2 + 0.3 * f))), deload: false, ...toRace });
      // the next build starts a bit below the old peak
      level = Math.max(level * 0.75, Math.min(level, peak * 0.75));
      longLevel = Math.max(8, longPeak * 0.6);
      built = 0;
      continue;
    }
    if (!race || k === undefined) {
      out.push({ weekOf: w, phase: 'maintain', km: round(Math.max(15, peak * 0.5)), longKm: half(Math.min(12, longPeak * 0.5)), deload: false });
      continue;
    }
    const taper = TAPER[race.distance];
    if (holidayDays(w, plan.blackouts) >= 4) {
      out.push({ weekOf: w, phase: 'holiday', km: round(Math.min(20, Math.max(12, level * 0.45))), longKm: 0, deload: false, race, weeksToRace: k });
      // after the break the build resumes below where it stopped
      if (!wasHoliday) {
        level *= 0.8;
        longLevel *= 0.75;
      }
      wasHoliday = true;
      built = 0;
      continue;
    }
    wasHoliday = false;
    if (k < taper) {
      const f = TAPER_FACTOR[race.distance][taper - 1 - k];
      const isRace = k === 0;
      out.push({
        weekOf: w,
        phase: isRace ? 'race' : 'taper',
        km: round(Math.max(12, peak * f)),
        longKm: isRace ? RACE_KM[race.distance] : half(Math.max(8, longPeak * (k === taper - 1 ? 0.7 : 0.5))),
        deload: false,
        race,
        weeksToRace: k,
      });
      if (isRace) {
        peak = Math.max(peak, level);
      }
      continue;
    }

    const phase: Phase = weekNo < RETURN_WEEKS && !prev ? 'return' : k - taper < SPECIFIC[race.distance] ? 'specific' : 'base';
    built++;
    const deload = built === DELOAD_EVERY;
    let km: number;
    let longKm: number;
    if (deload) {
      km = level * 0.8;
      longKm = longLevel * 0.75;
      built = 0;
    } else {
      level = Math.min(PEAK_KM[race.distance], level + Math.max(2, level * 0.1));
      longLevel = Math.min(LONG_CAP[race.distance], longLevel + (longLevel < 16 ? 1.5 : 2));
      km = level;
      longKm = longLevel;
    }
    longKm = half(Math.min(longKm, Math.max(6, km * LONG_SHARE[race.distance])));
    const minEasy = phase === 'return' ? 3 : MIN_EASY;
    km = round(Math.max(km, longKm + 3 * minEasy));
    peak = Math.max(peak, km);
    longPeak = Math.max(longPeak, longKm);
    out.push({ weekOf: w, phase, km, longKm, deload, race, weeksToRace: k });
  }
  return out;
}

// ---- strength & mobility ----

type Level = 'intro' | 'build' | 'maintain' | 'light';
const SETS: Record<Level, number> = { intro: 2, build: 3, maintain: 2, light: 1 };
const reps = (n: number): Txt => ({ en: '{n} reps', vars: { n } });
const perSide = (n: number): Txt => ({ en: '{n} per side', vars: { n } });
const secs = (a: number, b: number): Txt => ({ en: '{a}–{b} s', vars: { a, b } });
const secsSide = (n: number): Txt => ({ en: '{n} s per side', vars: { n } });

const LEGS = (lv: Level): Exercise[] => [
  { id: 'goblet-squat', name: 'Goblet squat', sets: SETS[lv], reps: reps(10), weighted: true, cue: 'Dumbbell at the chest, knees over the toes, back straight.' },
  { id: 'split-squat', name: 'Split squat', sets: SETS[lv], reps: perSide(8), weighted: true, cue: 'Slow down (3 s), back knee almost to the floor.' },
  { id: 'step-down', name: 'Step-down', sets: SETS[lv], reps: perSide(10), cue: 'From a step, lower slowly; knee stays in line with the foot. Good for the front of the thigh.' },
  { id: 'sl-rdl', name: 'Single-leg Romanian deadlift', sets: SETS[lv], reps: perSide(8), weighted: true, cue: 'Hips back, back flat, feel the back of the thigh.' },
  { id: 'calf-raise', name: 'Single-leg calf raise', sets: SETS[lv], reps: perSide(12), cue: 'On a step edge, all the way up and slowly down.' },
  { id: 'wall-sit', name: 'Wall sit', sets: SETS[lv], reps: secs(30, 45), cue: 'Thighs parallel to the floor.' },
];
const UPPER = (lv: Level): Exercise[] => [
  { id: 'push-up', name: 'Push-up', sets: SETS[lv], reps: reps(10), cue: 'Body in one line; on the knees or hands raised if needed.' },
  { id: 'row', name: 'One-arm dumbbell row', sets: SETS[lv], reps: perSide(10), weighted: true, cue: 'Hand and knee on a chair or sofa, pull the elbow back.' },
  { id: 'press', name: 'Shoulder press', sets: SETS[lv], reps: reps(10), weighted: true, cue: 'Standing, ribs down, press straight up.' },
  { id: 'plank', name: 'Plank', sets: SETS[lv], reps: secs(30, 45), cue: 'Elbows under the shoulders, squeeze the glutes.' },
  { id: 'side-plank', name: 'Side plank', sets: SETS[lv], reps: secsSide(25), cue: 'Hips high, body in one line.' },
  { id: 'dead-bug', name: 'Dead bug', sets: SETS[lv], reps: perSide(8), cue: 'Lower back stays on the floor.' },
];
const MOBILITY: Exercise[] = [
  { id: 'hip-flexor', name: 'Hip flexor stretch', sets: 1, reps: secsSide(45), cue: 'Half kneeling, push the hip forward, glute tight.' },
  { id: 'calf-stretch', name: 'Calf stretch', sets: 1, reps: secsSide(45), cue: 'Against a wall, back heel down, knee straight then bent.' },
  { id: 'hamstring', name: 'Hamstring stretch', sets: 1, reps: secsSide(45), cue: 'Heel on a step, lean forward from the hips.' },
  { id: 'pigeon', name: 'Pigeon stretch', sets: 1, reps: secsSide(45), cue: 'For the glutes and outer hip.' },
  { id: 't-spine', name: 'Thoracic rotation', sets: 1, reps: perSide(8), cue: 'On all fours, hand behind the head, open the elbow to the ceiling.' },
];

function strengthLevel(s: SeasonWeek): { legs: Level | null; upper: Level | null } {
  switch (s.phase) {
    case 'return':
      return { legs: 'intro', upper: 'intro' };
    case 'base':
      return { legs: s.deload ? 'maintain' : 'build', upper: s.deload ? 'maintain' : 'build' };
    case 'specific':
      return { legs: s.deload ? 'light' : s.race?.distance === 'marathon' ? 'build' : 'maintain', upper: 'maintain' };
    case 'taper':
      return { legs: s.weeksToRace === 1 ? 'light' : 'maintain', upper: 'maintain' };
    case 'race':
      // no leg session in the last 5 days before a race
      return { legs: null, upper: 'light' };
    case 'recovery':
      return { legs: s.weeksToRace !== undefined && s.km < 18 ? null : 'intro', upper: 'intro' };
    case 'holiday':
      return { legs: null, upper: 'intro' };
    case 'maintain':
      return { legs: 'maintain', upper: 'maintain' };
  }
}

// ---- the sessions of a week ----

const WEEKDAY = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

/** Main sets for the quality run, rotated week by week. */
function qualitySet(s: SeasonWeek, idx: number, km: number): Txt[] {
  const d = s.race?.distance ?? 'half';
  const warm: Txt = { en: 'Warm up 2 km easy, cool down 1–2 km easy.' };
  if (s.phase === 'base') {
    const sets: Txt[] = [
      { en: '3 × 8 min comfortably hard (threshold), 2 min easy jog between.' },
      { en: '3 × 10 min comfortably hard (threshold), 2 min easy jog between.' },
      { en: '2 × 15 min comfortably hard (threshold), 3 min easy jog between.' },
      { en: '4 × 6 min comfortably hard (threshold), 90 s easy jog between.' },
    ];
    return [km < 7 ? sets[0] : sets[idx % sets.length], warm, { en: 'Threshold: you can speak a few words, not sentences.' }];
  }
  if (s.phase === 'specific') {
    const sets: Record<string, Txt[]> = {
      half: [
        { en: '5 × 1 km at half-marathon pace, 2 min easy jog between.' },
        { en: '3 × 2 km at half-marathon pace, 2 min easy jog between.' },
        { en: '2 × 4 km at half-marathon pace, 3 min easy jog between.' },
        { en: '6 × 800 m a little faster than half-marathon pace, 90 s jog between.' },
      ],
      marathon: [
        { en: '3 × 3 km comfortably hard (threshold), 2 min easy jog between.' },
        { en: '2 × 20 min at a steady, controlled effort, 3 min easy jog between.' },
        { en: '5 × 1 km comfortably hard (threshold), 90 s easy jog between.' },
        { en: '2 × 15 min comfortably hard (threshold), 3 min easy jog between.' },
      ],
      short: [
        { en: '6 × 800 m at 10k pace, 2 min easy jog between.' },
        { en: '5 × 1 km at 10k pace, 2 min easy jog between.' },
        { en: '8 × 400 m at 5k pace, 90 s easy jog between.' },
        { en: '3 × 2 km at 10k pace, 3 min easy jog between.' },
      ],
    };
    const list = sets[d === 'half' || d === 'marathon' ? d : 'short'];
    return [list[idx % list.length], warm];
  }
  if (s.phase === 'taper') return [{ en: '3 × 1 km at race pace, 2 min easy jog between. Keep it controlled.' }, warm];
  return [{ en: '2 × 1 km at race pace, 2 min easy jog between. Just to stay sharp.' }, warm];
}

function longDetails(s: SeasonWeek, idx: number): Txt[] {
  const easy: Txt = { en: 'Easy, conversational pace. Drink and eat as you would on race day.' };
  if (s.phase === 'specific' && !s.deload && idx % 2 === 1) {
    if (s.race?.distance === 'marathon') {
      const mp = Math.min(16, Math.max(6, Math.round(s.longKm * 0.4)));
      return [{ en: 'The last {mp} km at goal marathon pace.', vars: { mp } }, easy];
    }
    if (s.race?.distance === 'half') return [{ en: 'The last {mp} km at goal half-marathon pace.', vars: { mp: Math.min(8, Math.max(3, Math.round(s.longKm * 0.3))) } }, easy];
  }
  return [easy];
}

function strengthSession(id: string, weekOf: string, date: string, which: 'legs' | 'upper', lv: Level): PlannedSession {
  const exercises = which === 'legs' ? LEGS(lv) : UPPER(lv);
  return {
    id,
    weekOf,
    date,
    kind: 'strength',
    type: 'strength',
    title: which === 'legs' ? { en: 'Strength A: legs' } : { en: 'Strength B: upper body & core' },
    details: [
      { en: '{sets} rounds, 60–90 s rest between exercises. Then 10 min mobility.', vars: { sets: SETS[lv] } },
      ...(lv === 'light' ? [{ en: 'Light week: one round, no fatigue.' }] : []),
    ],
    minutes: lv === 'light' ? 15 : SETS[lv] === 3 ? 35 : 25,
    exercises,
  };
}

const mobilitySession = (id: string, weekOf: string, date: string): PlannedSession => ({
  id,
  weekOf,
  date,
  kind: 'mobility',
  type: 'mobility',
  title: { en: 'Mobility' },
  details: [{ en: '10–15 min, slow and relaxed. Good on a rest day or after work.' }],
  minutes: 15,
  exercises: MOBILITY,
});

/** The planned sessions of one week (Mon–Sun). Pattern: Tue quality + legs, Wed easy, Thu mobility, Fri easy + strides + upper body, Sun long. */
export function planWeek(s: SeasonWeek, weekIdx: number): PlannedSession[] {
  const w = s.weekOf;
  const day = (i: number) => addDays(w, i);
  const run = (i: number, type: WorkoutType, km: number, title: Txt, details: Txt[]): PlannedSession => ({ id: `${w}-${WEEKDAY[i]}-run`, weekOf: w, date: day(i), kind: 'run', type, title, details, km });
  const out: PlannedSession[] = [];
  const lv = strengthLevel(s);
  const strides: Txt = { en: 'At the end 4 × 20 s strides: quick and relaxed, not a sprint, walk back.' };
  const easyTxt: Txt = { en: 'Easy, you can talk in full sentences. Pace does not matter.' };

  if (s.phase === 'holiday') {
    const k = Math.max(4, half(s.km / 3));
    out.push(run(1, 'easy', k, { en: 'Easy {km} km', vars: { km: k } }, [{ en: 'Holiday week: 30–40 min, whenever it fits.' }, easyTxt]));
    out.push(run(3, 'easy', k, { en: 'Easy {km} km + strides', vars: { km: k } }, [easyTxt, strides]));
    out.push(run(5, 'easy', k, { en: 'Easy {km} km', vars: { km: k } }, [{ en: 'Holiday week: 30–40 min, whenever it fits.' }, easyTxt]));
    if (lv.upper) out.push(strengthSession(`${w}-thu-strength`, w, day(3), 'upper', lv.upper));
    return out;
  }
  if (s.phase === 'recovery' || s.phase === 'maintain') {
    const long = s.longKm;
    const rest = Math.max(MIN_EASY * 2, s.km - long);
    const k = Math.max(MIN_EASY, half(rest / 2));
    out.push(run(2, 'recovery', k, { en: 'Easy {km} km', vars: { km: k } }, [easyTxt]));
    out.push(run(4, 'easy', k, { en: 'Easy {km} km + strides', vars: { km: k } }, [easyTxt, strides]));
    out.push(run(6, 'long', long, { en: 'Steady {km} km', vars: { km: long } }, [easyTxt]));
    if (lv.legs) out.push(strengthSession(`${w}-tue-strength`, w, day(1), 'legs', lv.legs));
    out.push(mobilitySession(`${w}-thu-mobility`, w, day(3)));
    if (lv.upper) out.push(strengthSession(`${w}-fri-strength`, w, day(4), 'upper', lv.upper));
    return sortSessions(out);
  }
  if (s.phase === 'race' && s.race) {
    const shortRace = s.race.distance === '5k' || s.race.distance === '10k';
    // races on a weekday: the race replaces that day's run
    const raceDay = daysBetween(w, s.race.date);
    const tue = Math.max(MIN_EASY, half((s.km - RACE_KM[s.race.distance]) * 0.45));
    const wed = Math.max(MIN_EASY, half((s.km - RACE_KM[s.race.distance]) * 0.3));
    const fri = Math.max(3, half(Math.min(6, (s.km - RACE_KM[s.race.distance]) * 0.25)));
    if (raceDay > 1) out.push(run(1, 'tempo', tue, { en: 'Sharpener {km} km', vars: { km: tue } }, qualitySet(s, weekIdx, tue)));
    if (raceDay > 2) out.push(run(2, 'easy', wed, { en: 'Easy {km} km', vars: { km: wed } }, [easyTxt]));
    if (raceDay > 4) out.push(run(4, 'easy', fri, { en: 'Shakeout {km} km + strides', vars: { km: fri } }, [{ en: 'Very easy, legs fresh for the race.' }, strides]));
    out.push({
      id: `${w}-race`,
      weekOf: w,
      date: s.race.date,
      kind: 'race',
      type: 'race',
      title: { en: 'Race day: {name}', vars: { name: s.race.name } },
      details: [{ en: 'Start controlled, the first km a little slower than goal pace.' }, { en: shortRace ? 'Warm up 10 min easy with a few strides.' : 'Eat a familiar breakfast 3 h before the start.' }],
      km: RACE_KM[s.race.distance],
    });
    if (lv.upper && raceDay > 3) out.push(strengthSession(`${w}-tue-strength`, w, day(1), 'upper', lv.upper));
    out.push(mobilitySession(`${w}-thu-mobility`, w, day(Math.min(3, Math.max(0, raceDay - 2)))));
    return sortSessions(out);
  }

  // return, base, specific, taper: four runs
  const long = s.longKm;
  const minEasy = s.phase === 'return' ? 3 : MIN_EASY;
  const rest = Math.max(3 * minEasy, s.km - long);
  const quality = s.phase !== 'return' && !(s.deload && s.phase === 'base');
  const q = Math.max(minEasy, half(rest * (quality ? 0.38 : 0.34)));
  const e1 = Math.max(minEasy, half((rest - q) / 2));
  const e2 = Math.max(minEasy, half(rest - q - e1));

  if (quality) out.push(run(1, s.phase === 'specific' && weekIdx % 2 ? 'intervals' : 'tempo', q, s.phase === 'taper' ? { en: 'Race-pace check {km} km', vars: { km: q } } : { en: 'Quality run {km} km', vars: { km: q } }, qualitySet(s, weekIdx, q)));
  else out.push(run(1, 'easy', q, { en: 'Easy {km} km + strides', vars: { km: q } }, [easyTxt, strides]));
  out.push(run(2, 'easy', e1, { en: 'Easy {km} km', vars: { km: e1 } }, [easyTxt]));
  out.push(run(4, 'easy', e2, { en: 'Easy {km} km + strides', vars: { km: e2 } }, [easyTxt, strides]));
  out.push(run(6, 'long', long, { en: 'Long run {km} km', vars: { km: long } }, longDetails(s, weekIdx)));
  if (lv.legs) out.push(strengthSession(`${w}-tue-strength`, w, day(1), 'legs', lv.legs));
  out.push(mobilitySession(`${w}-thu-mobility`, w, day(3)));
  if (lv.upper) out.push(strengthSession(`${w}-fri-strength`, w, day(4), 'upper', lv.upper));
  return sortSessions(out);
}

const KIND_ORDER: Record<SessionKind, number> = { race: 0, run: 1, strength: 2, mobility: 3 };
const sortSessions = (l: PlannedSession[]) => l.sort((a, b) => a.date.localeCompare(b.date) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);

// ---- applying the runner's changes and their Strava runs ----

export const RUN_SPORTS = ['Run', 'TrailRun', 'VirtualRun'];

export interface RunLike {
  id: number;
  name: string;
  sportType: string;
  distanceM: number;
  movingTimeS: number;
  startDateLocal: string;
}

const sumRuns = (runs: RunLike[]): ActualRun => ({
  km: Math.round(runs.reduce((s, r) => s + r.distanceM, 0) / 100) / 10,
  movingTimeS: runs.reduce((s, r) => s + r.movingTimeS, 0),
  activityIds: runs.map((r) => r.id),
  names: runs.map((r) => r.name),
});

/** One week as the runner sees it: planned sessions with their changes, matched to the Strava runs of each day. */
export function buildWeek(plan: TrainingPlan, weekOf: string, overrides: SessionOverride[], activities: RunLike[]): TrainingWeek {
  const season = buildSeason(plan);
  const idx = season.findIndex((s) => s.weekOf === weekOf);
  const s = idx >= 0 ? season[idx] : null;
  const byId = new Map(overrides.map((o) => [o.id, o]));
  const runs = activities.filter((a) => RUN_SPORTS.includes(a.sportType) && a.startDateLocal.slice(0, 10) >= weekOf && a.startDateLocal.slice(0, 10) <= addDays(weekOf, 6));
  const runsOn = (d: string) => runs.filter((r) => r.startDateLocal.slice(0, 10) === d);

  const sessions: TrainingSession[] = (s ? planWeek(s, idx) : []).map((p) => {
    const o = byId.get(p.id);
    const date = o?.date && o.date >= weekOf && o.date <= addDays(weekOf, 6) ? o.date : p.date;
    const ses: TrainingSession = { ...p, date, status: 'planned', doneExercises: o?.done ?? [], weights: o?.weights ?? {} };
    if (date !== p.date) ses.movedFrom = p.date;
    if (p.kind === 'run' || p.kind === 'race') {
      const r = runsOn(date);
      if (r.length) ses.actual = sumRuns(r);
    }
    if (o?.status) ses.status = o.status;
    else if (ses.actual) ses.status = 'done';
    else if (ses.exercises?.length && ses.doneExercises.length >= ses.exercises.length) ses.status = 'done';
    return ses;
  });
  sessions.sort((a, b) => a.date.localeCompare(b.date) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);

  const runDays = new Set(sessions.filter((x) => x.kind === 'run' || x.kind === 'race').map((x) => x.date));
  const extraDays = [...new Set(runs.map((r) => r.startDateLocal.slice(0, 10)))].filter((d) => !runDays.has(d)).sort();
  const extras = extraDays.map((date) => ({ date, ...sumRuns(runsOn(date)) }));
  const plannedKm = half(sessions.reduce((n, x) => n + (x.km ?? 0), 0));
  const actualKm = Math.round(runs.reduce((n, r) => n + r.distanceM, 0) / 100) / 10;
  return { weekOf, season: s, sessions, extras, plannedKm, actualKm };
}

// ---- validating what the runner sends ----

export interface PlanInput {
  races?: unknown;
  blackouts?: unknown;
  startKm?: unknown;
  startLongKm?: unknown;
}

/** Check a plan from the client; returns an error message or the clean plan. */
export function validatePlan(b: PlanInput, today: string, prev: TrainingPlan | null): TrainingPlan | string {
  if (!Array.isArray(b.races) || b.races.length < 1 || b.races.length > 4) return 'Add one to four races.';
  const races: TrainingRace[] = [];
  for (const r of b.races as Partial<TrainingRace>[]) {
    const name = typeof r?.name === 'string' ? r.name.trim().slice(0, 80) : '';
    if (!name) return 'Every race needs a name.';
    if (!isIsoDate(r.date) || r.date <= today || daysBetween(today, r.date) > 730) return 'Race dates must be within the next two years.';
    if (!RACE_DISTANCES.includes(r.distance as RaceDistance)) return 'Unknown race distance.';
    races.push({ name, date: r.date, distance: r.distance as RaceDistance });
  }
  races.sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 1; i < races.length; i++) if (daysBetween(races[i - 1].date, races[i].date) < 21) return 'Leave at least three weeks between races.';
  const blackouts: TrainingBlackout[] = [];
  if (b.blackouts !== undefined) {
    if (!Array.isArray(b.blackouts) || b.blackouts.length > 6) return 'At most six holidays.';
    for (const x of b.blackouts as Partial<TrainingBlackout>[]) {
      if (!isIsoDate(x?.from) || !isIsoDate(x?.to) || x.to < x.from || daysBetween(x.from, x.to) > 62) return 'Holidays need a start and an end, at most two months apart.';
      blackouts.push({ from: x.from, to: x.to, ...(typeof x.label === 'string' && x.label.trim() ? { label: x.label.trim().slice(0, 60) } : {}) });
    }
  }
  const startKm = Number(b.startKm);
  const startLongKm = Number(b.startLongKm);
  if (!Number.isFinite(startKm) || startKm < 0 || startKm > 150) return 'Weekly km must be between 0 and 150.';
  if (!Number.isFinite(startLongKm) || startLongKm < 0 || startLongKm > 45) return 'Longest run must be between 0 and 45 km.';
  const now = new Date().toISOString();
  return {
    races,
    blackouts,
    // keep the start when only details change, so past weeks stay as they were
    startDate: prev && prev.startDate <= today ? prev.startDate : mondayOf(today),
    startKm: Math.round(startKm),
    startLongKm: Math.round(startLongKm),
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
}
