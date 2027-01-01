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
  /** The runner keeps training there: three runs a week with a long one. */
  running?: boolean;
}

/** From this week on the plan starts again from what the runner can really do, on their own days. */
export interface PlanCheckpoint {
  /** Monday */
  from: string;
  /** Weekly km and longest run just before that week. */
  km: number;
  longKm: number;
  /** Runs on Mon, Wed (quality), Fri, Sun instead of Tue (quality), Wed, Fri, Sun. */
  mondayStart?: boolean;
  /** Every other Friday short fast reps instead of strides. */
  shortReps?: boolean;
}

export interface TrainingPlan {
  races: TrainingRace[];
  blackouts: TrainingBlackout[];
  /** Monday of the first planned week. */
  startDate: string;
  /** Weekly km the runner can do now, and their current longest comfortable run. */
  startKm: number;
  startLongKm: number;
  /** Current 10k time in seconds; paces are derived from it. */
  ref10kS?: number;
  checkpoint?: PlanCheckpoint;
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
  /** Copied from the plan's checkpoint. */
  mondayStart?: boolean;
  shortReps?: boolean;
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
  /** A how-to written by the coach (built-in exercises use GUIDES). */
  steps?: string[];
  mistakes?: string[];
  /** https link to a video. */
  video?: string;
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
  /** Structure of a run: warm-up, main set, cool-down. */
  blocks?: Block[];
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
  /** The coach's own version of this session (replaces the generated one), or a session the coach added. */
  replace?: SessionContent;
  added?: boolean;
  removed?: boolean;
  /** The coach's feedback on how it went. */
  feedback?: string;
  feedbackAt?: string;
  /** A saved Strava route to run this session on. */
  route?: SessionRoute;
  /** Only on the week note (id `${weekOf}-note`). */
  note?: string;
  updatedAt: string;
}

/** A saved Strava route linked to a session (a snapshot: name, distance, shape). */
export interface SessionRoute {
  id: string;
  name: string;
  km: number;
  elevationM: number;
  /** Google encoded polyline (summary). */
  polyline: string;
}

/** What a coach can write for a session. Texts may be plain strings in the runner's language. */
export interface SessionContent {
  kind: SessionKind;
  type: SessionType;
  title: Txt;
  details: Txt[];
  km?: number;
  minutes?: number;
  blocks?: Block[];
  exercises?: Exercise[];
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
  /** Changed or added by the coach. */
  custom?: boolean;
  route?: SessionRoute;
  feedback?: string;
  feedbackAt?: string;
}

export interface TrainingWeek {
  weekOf: string;
  season: SeasonWeek | null;
  sessions: TrainingSession[];
  /** Runs on days without a planned run. */
  extras: (ActualRun & { date: string })[];
  plannedKm: number;
  actualKm: number;
  /** The coach's note for the week. */
  note?: string;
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
  /** The next open sessions from today on (no mobility), up to four within two weeks. */
  upcoming?: TrainingSession[];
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
const PEAK_KM: Record<RaceDistance, number> = { '5k': 30, '10k': 32, half: 44, marathon: 54 };
const LONG_CAP: Record<RaceDistance, number> = { '5k': 12, '10k': 15, half: 21, marathon: 32 };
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
/** No run much longer than the longest of the past weeks (Frandsen et al., BJSM 2025). */
const LONG_GROWTH = 1.1;
/** 10 % of a short run is very little: between 10 and 16 km steps of 1.5 km are fine. */
const longLimit = (before: number) => Math.max(before * LONG_GROWTH, before >= 10 ? Math.min(before + 1.5, 16) : 0);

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
  const cp = plan.checkpoint;
  /** Longest run of the three weeks before (0 after a holiday without long runs). */
  const recentLong = () => {
    // weeks planned before the checkpoint say nothing about what was really run
    const known = out.slice(-3).map((x) => (cp && x.weekOf < cp.from ? 0 : x.longKm));
    const passed = cp && out.length ? weeksBetween(cp.from, out[out.length - 1].weekOf) : Infinity;
    return Math.max(0, ...known, cp && passed >= 0 && passed < 2 ? cp.longKm : 0);
  };

  for (let w = first; w <= last; w = addDays(w, 7), weekNo++) {
    if (cp?.from === w) {
      level = cp.km;
      longLevel = cp.longKm;
      peak = level;
      longPeak = longLevel;
      built = 0;
    }
    const race = races.find((r) => mondayOf(r.date) >= w);
    const prev = [...races].reverse().find((r) => mondayOf(r.date) < w);
    const k = race ? weeksBetween(w, race.date) : undefined;
    const since = prev ? weeksBetween(prev.date, w) : Infinity;
    const toRace = race ? { race, weeksToRace: k } : {};

    if (prev && since <= RECOVERY[prev.distance]) {
      const f = since / (RECOVERY[prev.distance] + 1);
      out.push({ weekOf: w, phase: 'recovery', km: round(Math.max(12, peak * (0.2 + 0.6 * f))), longKm: half(Math.max(5, longPeak * (0.2 + 0.5 * f))), deload: false, ...toRace });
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
      const running = plan.blackouts.some((b) => b.running && holidayDays(w, [b]) >= 4);
      if (running) {
        // 20 / 24 / 20 km after a 30 km peak keeps the legs used to it; one short quality run
        const n = out.filter((x) => x.phase === 'holiday' && daysBetween(x.weekOf, w) < 28).length;
        const longKm = half(longPeak * (n % 2 ? 0.8 : 0.67));
        out.push({ weekOf: w, phase: 'holiday', km: round(longKm + Math.min(16, level * 0.35)), longKm, deload: false, race, weeksToRace: k });
        if (!wasHoliday) level *= 0.9;
        wasHoliday = true;
        built = 0;
        continue;
      }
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
        km: round(Math.max(isRace ? RACE_KM[race.distance] + 12 : 12, peak * f)),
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
    // the first week has nothing before it, a checkpoint brings its own longest run
    const before = cp?.from === w || !out.length ? (cp?.from === w ? cp.longKm : plan.startLongKm) : recentLong();
    if (before > 0) longKm = Math.min(longKm, Math.max(6, half(longLimit(before))));
    if (!deload) longLevel = Math.max(Math.min(longLevel, longKm), 6);
    const minEasy = phase === 'return' ? 3 : MIN_EASY;
    km = round(Math.max(km, longKm + 3 * minEasy));
    peak = Math.max(peak, km);
    longPeak = Math.max(longPeak, longKm);
    out.push({ weekOf: w, phase, km, longKm, deload, race, weeksToRace: k });
  }
  return cp ? out.map((x) => (x.weekOf >= cp.from ? { ...x, ...(cp.mondayStart ? { mondayStart: true } : {}), ...(cp.shortReps ? { shortReps: true } : {}) } : x)) : out;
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
/** From the build phase on: few reps, heavy, one leg at a time (Llanos-Lagos et al. 2024). */
const range = (a: number, b: number): Txt => ({ en: '{a}–{b} per side', vars: { a, b } });
const HEAVY_LEGS = (lv: Level): Exercise[] => [
  { id: 'bulgarian-split-squat', name: 'Bulgarian split squat', sets: SETS[lv], reps: range(6, 8), weighted: true, cue: 'Back foot on a chair or sofa, lower slowly.' },
  { id: 'reverse-lunge', name: 'Reverse lunge', sets: SETS[lv], reps: range(6, 8), weighted: true, cue: 'Big step back, upper body upright.' },
  { id: 'sl-rdl', name: 'Single-leg Romanian deadlift', sets: SETS[lv], reps: range(6, 8), weighted: true, cue: 'Hips back, back flat, feel the back of the thigh.' },
  { id: 'calf-raise', name: 'Single-leg calf raise', sets: SETS[lv], reps: range(8, 10), weighted: true, cue: 'On a step edge, all the way up and slowly down.' },
  { id: 'step-down', name: 'Step-down', sets: SETS[lv], reps: range(6, 8), cue: 'From a step, lower slowly; knee stays in line with the foot. Good for the front of the thigh.' },
];
/** Muscle grows across 8–12 reps when the last ones are hard; more weight once 12 are clean. */
const grow: Txt = { en: '{a}–{b} reps', vars: { a: 8, b: 12 } };
const UPPER = (lv: Level): Exercise[] => [
  { id: 'push-up', name: 'Push-up', sets: SETS[lv], reps: grow, cue: 'Body in one line; on the knees or hands raised if needed.' },
  { id: 'row', name: 'One-arm dumbbell row', sets: SETS[lv], reps: range(8, 12), weighted: true, cue: 'Hand and knee on a chair or sofa, pull the elbow back.' },
  { id: 'press', name: 'Shoulder press', sets: SETS[lv], reps: grow, weighted: true, cue: 'Standing, ribs down, press straight up.' },
  { id: 'lateral-raise', name: 'Lateral raise', sets: SETS[lv], reps: reps(12), weighted: true, cue: 'Light weight, arms out to shoulder height, lower slowly.' },
  { id: 'plank', name: 'Plank', sets: SETS[lv], reps: secs(30, 45), cue: 'Elbows under the shoulders, squeeze the glutes.' },
  { id: 'side-plank', name: 'Side plank', sets: SETS[lv], reps: secsSide(25), cue: 'Hips high, body in one line.' },
  { id: 'dead-bug', name: 'Dead bug', sets: SETS[lv], reps: perSide(8), cue: 'Lower back stays on the floor.' },
];
/** Second upper-body day of the week, so that every muscle gets two turns with fresh arms. */
const UPPER_2 = (lv: Level): Exercise[] => [
  { id: 'floor-press', name: 'Dumbbell floor press', sets: SETS[lv], reps: grow, weighted: true, cue: 'Lie on your back, elbows at 45 degrees, press up.' },
  { id: 'bent-row', name: 'Bent-over dumbbell row', sets: SETS[lv], reps: grow, weighted: true, cue: 'Hips back, back flat, pull both dumbbells to the hips.' },
  { id: 'reverse-fly', name: 'Reverse fly', sets: SETS[lv], reps: reps(12), weighted: true, cue: 'Light weight, arms wide, squeeze the shoulder blades.' },
  { id: 'curl', name: 'Biceps curl', sets: SETS[lv], reps: grow, weighted: true, cue: 'Elbows stay at the body, no swinging.' },
  { id: 'triceps', name: 'Overhead triceps extension', sets: SETS[lv], reps: grow, weighted: true, cue: 'One dumbbell in both hands, elbows point forward.' },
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
      // tired thighs decide the last third of a long race: keep building until the taper
      return { legs: s.deload ? 'light' : s.race?.distance === 'marathon' || s.race?.distance === 'half' ? 'build' : 'maintain', upper: s.deload ? 'maintain' : 'build' };
    case 'taper':
      return { legs: s.weeksToRace === 1 ? 'light' : 'maintain', upper: 'maintain' };
    case 'race':
      // no leg session in the last 5 days before a race
      return { legs: null, upper: 'light' };
    case 'recovery':
      return { legs: s.km < 22 ? null : 'intro', upper: 'intro' };
    case 'holiday':
      return { legs: null, upper: 'intro' };
    case 'maintain':
      return { legs: 'maintain', upper: 'maintain' };
  }
}

// ---- workout structure and paces ----

/** Effort of one part of a run. Paces come from the runner's 10k time (see paceRange). */
export type Intensity = 'easy' | 'long' | 'jog' | 'walk' | 'steady' | 'mp' | 'hmp' | 'threshold' | '10k' | '5k' | 'stride';

export interface Segment {
  intensity: Intensity;
  km?: number;
  seconds?: number;
}

/** One step of a run: warm-up, a repeated set with recoveries, cool-down. */
export interface Block {
  kind: 'warmup' | 'main' | 'cooldown' | 'strides';
  reps: number;
  work: Segment;
  rest?: Segment;
}

/** Pace window as a share of 10k pace (slow end first: higher = slower). Easy, long and threshold follow trainingsplan-2027 (version 2). */
const PACE_FACTOR: Partial<Record<Intensity, [number, number]>> = {
  easy: [1.205, 1.09],
  long: [1.22, 1.12],
  jog: [1.45, 1.3],
  steady: [1.15, 1.1],
  mp: [1.11, 1.08],
  hmp: [1.06, 1.03],
  threshold: [1.022, 0.995],
  '10k': [1.01, 0.98],
  '5k': [0.97, 0.94],
};
/** Without a 10k time the estimate assumes 6:00 /km at 10k. */
const DEFAULT_10K_PACE = 360;

/** Pace range in s/km (slow, fast) for an effort, or null where pace does not apply. */
export function paceRange(i: Intensity, ref10kS?: number): [number, number] | null {
  const f = PACE_FACTOR[i];
  if (!f || !ref10kS) return null;
  const p = ref10kS / 10;
  return [Math.round(p * f[0]), Math.round(p * f[1])];
}

const midPace = (i: Intensity, ref10kS?: number) => {
  const f = PACE_FACTOR[i] ?? [1.3, 1.3];
  return ((ref10kS ?? DEFAULT_10K_PACE * 10) / 10) * ((f[0] + f[1]) / 2);
};

export const raceIntensity = (d: RaceDistance): Intensity => (d === 'marathon' ? 'mp' : d === 'half' ? 'hmp' : d);

/** Seconds for one segment at the middle of its pace window. */
export const segmentSeconds = (s: Segment, ref10kS?: number) => s.seconds ?? (s.km ?? 0) * midPace(s.intensity, ref10kS);
const segKm = (s: Segment, ref?: number) => s.km ?? (s.seconds ?? 0) / midPace(s.intensity, ref);
const segSeconds = (s: Segment, pace: (i: Intensity) => number) => s.seconds ?? (s.km ?? 0) * pace(s.intensity);

/** Distance of a block list in km (time-based parts at the mid pace). */
export const blocksKm = (blocks: Block[], ref10kS?: number) =>
  blocks.reduce((n, b) => n + b.reps * segKm(b.work, ref10kS) + (b.rest ? (b.reps - 1) * segKm(b.rest, ref10kS) : 0), 0);

/** Estimated duration in minutes (fast end, slow end), rounded to 5. */
export function blocksMinutes(blocks: Block[], ref10kS?: number): [number, number] {
  const ref = ref10kS ?? DEFAULT_10K_PACE * 10;
  const at = (k: 0 | 1) => (i: Intensity) => ((PACE_FACTOR[i] ?? [1.3, 1.3])[k] * ref) / 10;
  const total = (pace: (i: Intensity) => number) =>
    blocks.reduce((n, b) => n + b.reps * segSeconds(b.work, pace) + (b.rest ? (b.reps - 1) * segSeconds(b.rest, pace) : 0), 0) / 60;
  const r5 = (m: number) => Math.max(5, Math.round(m / 5) * 5);
  return [r5(total(at(1))), r5(total(at(0)))];
}

type Main = Omit<Block, 'kind'>;
const M = (reps: number, work: Segment, rest: Segment): Main => ({ reps, work, rest });
const jog = (seconds: number): Segment => ({ intensity: 'jog', seconds });
const MAIN_SETS: Record<'base' | 'half' | 'marathon' | 'short', Main[]> = {
  base: [M(3, { intensity: 'threshold', seconds: 480 }, jog(120)), M(3, { intensity: 'threshold', seconds: 600 }, jog(120)), M(2, { intensity: 'threshold', seconds: 900 }, jog(180)), M(4, { intensity: 'threshold', seconds: 360 }, jog(90))],
  half: [M(5, { intensity: 'hmp', km: 1 }, jog(120)), M(3, { intensity: 'hmp', km: 2 }, jog(120)), M(2, { intensity: 'hmp', km: 4 }, jog(180)), M(6, { intensity: 'threshold', km: 0.8 }, jog(90))],
  marathon: [M(3, { intensity: 'threshold', km: 3 }, jog(120)), M(2, { intensity: 'mp', seconds: 1200 }, jog(180)), M(5, { intensity: 'threshold', km: 1 }, jog(90)), M(2, { intensity: 'threshold', seconds: 900 }, jog(180))],
  short: [M(6, { intensity: '10k', km: 0.8 }, jog(120)), M(5, { intensity: '10k', km: 1 }, jog(120)), M(8, { intensity: '5k', km: 0.4 }, jog(90)), M(3, { intensity: '10k', km: 2 }, jog(180))],
};
const STRIDES: Block = { kind: 'strides', reps: 4, work: { intensity: 'stride', seconds: 20 }, rest: { intensity: 'walk', seconds: 60 } };

/** Warm-up, main set and cool-down that add up to about km. The main set rotates week by week and shrinks to fit. */
function qualityBlocks(main: Main[], idx: number, km: number): Block[] {
  const warm = km >= 7 ? 2 : 1.5;
  const room = km - warm - 1;
  const len = (m: Main) => blocksKm([{ kind: 'main', ...m }]);
  // this week's set; fewer reps when it does not fit the run, else the next one that fits
  let pick: Main = { ...main[idx % main.length] };
  while (pick.reps > 2 && len(pick) > room) pick = { ...pick, reps: pick.reps - 1 };
  if (len(pick) > room) {
    const order = [...main.slice(idx % main.length), ...main.slice(0, idx % main.length)];
    pick = order.find((m) => len(m) <= room) ?? [...main].sort((a, b) => len(a) - len(b))[0];
  }
  const mainKm = blocksKm([{ kind: 'main', ...pick }]);
  return [
    { kind: 'warmup', reps: 1, work: { intensity: 'easy', km: warm } },
    { kind: 'main', ...pick },
    { kind: 'cooldown', reps: 1, work: { intensity: 'easy', km: Math.max(1, half(km - warm - mainKm)) } },
  ];
}

/** Strides and the walks between them count about half a km. */
const easyBlocks = (km: number, strides = false): Block[] => (strides ? [{ kind: 'main', reps: 1, work: { intensity: 'easy', km: Math.max(2, km - 0.5) } }, STRIDES] : [{ kind: 'main', reps: 1, work: { intensity: 'easy', km } }]);

// ---- the sessions of a week ----

const UPPER_TXT = (lv: Level): Txt => ({ en: '{sets} rounds, 60–90 s rest. The last two reps should be hard but clean. Once you reach the top number in every set, take more weight.', vars: { sets: SETS[lv] } });

const WEEKDAY = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

function strengthSession(id: string, weekOf: string, date: string, which: 'legs' | 'upper' | 'upper2', lv: Level): PlannedSession {
  const exercises = which === 'upper' ? UPPER(lv) : which === 'upper2' ? UPPER_2(lv) : lv === 'build' || lv === 'maintain' ? HEAVY_LEGS(lv) : LEGS(lv);
  return {
    id,
    weekOf,
    date,
    kind: 'strength',
    type: 'strength',
    title: which === 'legs' ? { en: 'Strength A: legs' } : which === 'upper2' ? { en: 'Strength C: arms, back & shoulders' } : { en: 'Strength B: upper body & core' },
    details: [
      which === 'legs' && (lv === 'build' || lv === 'maintain')
        ? { en: '{sets} sets, heavy enough that at most two more clean reps were left. 2 min rest. After the run or in the evening.', vars: { sets: SETS[lv] } }
        : which === 'upper2'
          ? UPPER_TXT(lv)
          : which === 'upper'
            ? UPPER_TXT(lv)
            : { en: '{sets} rounds, 60–90 s rest between exercises. Then 10 min mobility.', vars: { sets: SETS[lv] } },
      ...(lv === 'light' ? [{ en: 'Light week: one round, no fatigue.' }] : []),
    ],
    minutes: lv === 'light' ? 15 : (SETS[lv] === 3 ? 35 : 25) - (which === 'upper2' ? 5 : 0),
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

/**
 * The planned sessions of one week (Mon–Sun). Pattern: Tue quality + legs, Wed easy, Thu mobility, Fri easy + strides + upper body, Sun long;
 * with mondayStart: Mon easy, Tue upper body, Wed quality + legs, Thu second upper body, Fri easy, Sat mobility, Sun long. Ids keep the names of the first pattern, so changes stay attached.
 */
export function planWeek(s: SeasonWeek, weekIdx: number): PlannedSession[] {
  const w = s.weekOf;
  // race weeks with a race before Sunday keep the first pattern
  const shift = !!s.mondayStart && ['return', 'base', 'specific', 'taper', 'race'].includes(s.phase) && (s.phase !== 'race' || !s.race || daysBetween(w, s.race.date) === 6);
  const DAYS = shift ? [0, 2, 0, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
  const day = (i: number) => addDays(w, DAYS[i]);
  /** Upper body: Friday, or Tuesday when that is a day without a run. */
  const upperDay = shift ? addDays(w, 1) : day(4);
  const run = (i: number, type: WorkoutType, title: Txt, blocks: Block[], details: Txt[]): PlannedSession => ({
    id: `${w}-${WEEKDAY[i]}-run`,
    weekOf: w,
    date: day(i),
    kind: 'run',
    type,
    title,
    details,
    km: half(blocksKm(blocks)),
    blocks,
  });
  const out: PlannedSession[] = [];
  const lv = strengthLevel(s);
  const easyTxt: Txt = { en: 'Easy, you can talk in full sentences.' };
  const stridesTxt: Txt = { en: 'Strides: quick and relaxed, not a sprint. Walk back between them.' };
  const EASY: Txt = { en: 'Easy run' };
  const EASY_STRIDES: Txt = { en: 'Easy run with strides' };

  if (s.phase === 'holiday' && s.longKm > 0) {
    const easy = Math.max(MIN_EASY, half((s.km - s.longKm) / 2));
    out.push(run(1, 'tempo', { en: 'Short threshold reps' }, qualityBlocks([M(4, { intensity: 'threshold', seconds: 240 }, jog(90))], 0, easy), [{ en: 'Holiday week: any day works. This run and the long one matter most.' }]));
    out.push(run(3, 'easy', EASY, easyBlocks(easy), [easyTxt]));
    out.push(run(5, 'long', { en: 'Long run' }, [{ kind: 'main', reps: 1, work: { intensity: 'long', km: s.longKm } }], [{ en: 'Early in the morning when it is hot. Go by heart rate, not pace.' }]));
    if (lv.upper) out.push(strengthSession(`${w}-thu-strength`, w, day(3), 'upper', lv.upper));
    return sortSessions(out);
  }
  if (s.phase === 'holiday') {
    const k = Math.max(4, half(s.km / 3));
    out.push(run(1, 'easy', EASY, easyBlocks(k), [{ en: 'Holiday week: 30–40 min, whenever it fits.' }, easyTxt]));
    out.push(run(3, 'easy', EASY_STRIDES, easyBlocks(k, true), [easyTxt, stridesTxt]));
    out.push(run(5, 'easy', EASY, easyBlocks(k), [{ en: 'Holiday week: 30–40 min, whenever it fits.' }, easyTxt]));
    if (lv.upper) out.push(strengthSession(`${w}-thu-strength`, w, day(3), 'upper', lv.upper));
    return sortSessions(out);
  }
  if (s.phase === 'recovery' || s.phase === 'maintain') {
    const long = s.longKm;
    const rest = Math.max(MIN_EASY * 2, s.km - long);
    const k = Math.max(MIN_EASY, half(rest / 2));
    out.push(run(2, 'recovery', { en: 'Recovery run' }, easyBlocks(k), [easyTxt]));
    out.push(run(4, 'easy', EASY_STRIDES, easyBlocks(k, true), [easyTxt, stridesTxt]));
    out.push(run(6, 'long', { en: 'Steady long run' }, [{ kind: 'main', reps: 1, work: { intensity: 'long', km: long } }], [easyTxt]));
    if (lv.legs) out.push(strengthSession(`${w}-tue-strength`, w, day(1), 'legs', lv.legs));
    out.push(mobilitySession(`${w}-thu-mobility`, w, day(3)));
    if (lv.upper) out.push(strengthSession(`${w}-fri-strength`, w, upperDay, 'upper', lv.upper));
    return sortSessions(out);
  }
  if (s.phase === 'race' && s.race) {
    const shortRace = s.race.distance === '5k' || s.race.distance === '10k';
    const ri = raceIntensity(s.race.distance);
    // races on a weekday: the race replaces that day's run
    const raceDay = daysBetween(w, s.race.date);
    const left = s.km - RACE_KM[s.race.distance];
    const tue = Math.max(5, half(left * 0.45));
    const wed = Math.max(MIN_EASY, half(left * 0.3));
    const fri = Math.max(3, half(Math.min(6, left * 0.25)));
    if (raceDay > 1) out.push(run(1, 'tempo', { en: 'Race-pace sharpener' }, qualityBlocks([M(2, { intensity: ri, km: 1 }, jog(120))], 0, tue), [{ en: 'Just to stay sharp. Controlled, not hard.' }]));
    if (raceDay > 2) out.push(run(2, 'easy', EASY, easyBlocks(wed), [easyTxt]));
    if (raceDay > 4) out.push(run(4, 'easy', { en: 'Shakeout with strides' }, easyBlocks(fri, true), [{ en: 'Very easy, legs fresh for the race.' }, stridesTxt]));
    out.push({
      id: `${w}-race`,
      weekOf: w,
      date: s.race.date,
      kind: 'race',
      type: 'race',
      title: { en: 'Race day: {name}', vars: { name: s.race.name } },
      details: [{ en: 'Start controlled, the first km a little slower than goal pace.' }, { en: shortRace ? 'Warm up 10 min easy with a few strides.' : 'Eat a familiar breakfast 3 h before the start.' }],
      km: RACE_KM[s.race.distance],
      blocks: [{ kind: 'main', reps: 1, work: { intensity: ri, km: RACE_KM[s.race.distance] } }],
    });
    if (lv.upper && raceDay > 3) out.push(strengthSession(`${w}-tue-strength`, w, shift ? upperDay : day(1), 'upper', lv.upper));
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
  const d = s.race?.distance ?? 'half';

  if (!quality) out.push(run(1, 'easy', EASY_STRIDES, easyBlocks(q, true), [easyTxt, stridesTxt]));
  else if (s.phase === 'taper') out.push(run(1, 'tempo', { en: 'Race-pace check' }, qualityBlocks([M(3, { intensity: raceIntensity(d), km: 1 }, jog(120))], 0, q), [{ en: 'Keep it controlled: you should finish feeling you could do more.' }]));
  else if (s.phase === 'base') out.push(run(1, 'tempo', { en: 'Threshold run' }, qualityBlocks(MAIN_SETS.base, weekIdx, q), [{ en: 'Threshold: comfortably hard. You can speak a few words, not sentences.' }]));
  else {
    const set = d === 'half' || d === 'marathon' ? MAIN_SETS[d] : MAIN_SETS.short;
    out.push(run(1, weekIdx % 2 ? 'intervals' : 'tempo', d === 'half' ? { en: 'Half-marathon pace session' } : d === 'marathon' ? { en: 'Threshold intervals' } : { en: 'Intervals' }, qualityBlocks(set, weekIdx, q), [{ en: 'Even pace across all reps. The last one should feel like the first.' }]));
  }
  out.push(run(2, 'easy', EASY, easyBlocks(e1), [easyTxt]));
  // marathon pace on tired legs starts 16 weeks out, every third week, in small doses
  const early = d === 'marathon' && s.phase === 'base' && (s.weeksToRace ?? 99) <= 16 && (s.weeksToRace ?? 0) % 3 === 1 && long >= 18;
  const finish = !s.deload && (early || (s.phase === 'specific' && weekIdx % 2 === 1 && (d === 'half' || d === 'marathon')));
  // short and fast every other week, never before a long run with race pace
  if (s.shortReps && !finish && !s.deload && (s.phase === 'base' || s.phase === 'specific') && weekIdx % 2 === 0)
    out.push(run(4, 'intervals', { en: 'Short intervals' }, qualityBlocks([M(8, { intensity: '5k', seconds: 45 }, jog(90))], 0, Math.max(5.5, e2)), [{ en: 'Quick but controlled, you should finish feeling you could do more. Heavy legs or a sore knee: just run easy.' }]));
  else out.push(run(4, 'easy', EASY_STRIDES, easyBlocks(e2, true), [easyTxt, stridesTxt]));

  const longTxt: Txt = { en: 'Easy, conversational pace. Drink and eat as you would on race day.' };
  if (finish) {
    const fk = early ? Math.min(8, Math.max(5, Math.round(long * 0.25))) : d === 'marathon' ? Math.min(12, Math.max(6, Math.round(long * 0.4))) : Math.min(8, Math.max(3, Math.round(long * 0.3)));
    out.push(
      run(6, 'long', d === 'marathon' ? { en: 'Long run with marathon-pace finish' } : { en: 'Long run with half-marathon-pace finish' }, [
        { kind: 'main', reps: 1, work: { intensity: 'long', km: long - fk } },
        { kind: 'main', reps: 1, work: { intensity: raceIntensity(d), km: fk } },
      ], [longTxt]),
    );
  } else out.push(run(6, 'long', { en: 'Long run' }, [{ kind: 'main', reps: 1, work: { intensity: 'long', km: long } }], [longTxt]));
  if (lv.legs) out.push(strengthSession(`${w}-tue-strength`, w, day(1), 'legs', lv.legs));
  const second = shift && !!lv.upper && s.phase !== 'taper';
  out.push(mobilitySession(`${w}-thu-mobility`, w, day(second ? 5 : 3)));
  if (lv.upper) out.push(strengthSession(`${w}-fri-strength`, w, upperDay, 'upper', lv.upper));
  if (second && lv.upper) out.push(strengthSession(`${w}-thu-strength`, w, day(3), 'upper2', lv.upper));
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

  const planned = s ? planWeek(s, idx) : [];
  const plannedIds = new Set(planned.map((p) => p.id));
  const added: PlannedSession[] = overrides
    .filter((o) => o.added && o.replace && o.date && !plannedIds.has(o.id))
    .map((o) => ({ id: o.id, weekOf, date: o.date!, ...o.replace! }));
  const sessions: TrainingSession[] = [...planned, ...added].flatMap((generated) => {
    const o = byId.get(generated.id);
    if (o?.removed) return [];
    const p: PlannedSession = o?.replace && !o.added ? { ...generated, blocks: undefined, exercises: undefined, km: undefined, minutes: undefined, ...o.replace } : generated;
    const date = !o?.added && o?.date && o.date >= weekOf && o.date <= addDays(weekOf, 6) ? o.date : p.date;
    const ses: TrainingSession = { ...p, date, status: 'planned', doneExercises: o?.done ?? [], weights: o?.weights ?? {} };
    if (date !== p.date) ses.movedFrom = p.date;
    if (o?.replace) ses.custom = true;
    if (o?.route && (p.kind === 'run' || p.kind === 'race')) ses.route = o.route;
    if (o?.feedback) {
      ses.feedback = o.feedback;
      ses.feedbackAt = o.feedbackAt;
    }
    if (p.kind === 'run' || p.kind === 'race') {
      const r = runsOn(date);
      if (r.length) ses.actual = sumRuns(r);
    }
    if (o?.status) ses.status = o.status;
    else if (ses.actual) ses.status = 'done';
    else if (ses.exercises?.length && ses.doneExercises.length >= ses.exercises.length) ses.status = 'done';
    return [ses];
  });
  sessions.sort((a, b) => a.date.localeCompare(b.date) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);

  const runDays = new Set(sessions.filter((x) => x.kind === 'run' || x.kind === 'race').map((x) => x.date));
  const extraDays = [...new Set(runs.map((r) => r.startDateLocal.slice(0, 10)))].filter((d) => !runDays.has(d)).sort();
  const extras = extraDays.map((date) => ({ date, ...sumRuns(runsOn(date)) }));
  const plannedKm = half(sessions.reduce((n, x) => n + (x.km ?? 0), 0));
  const actualKm = Math.round(runs.reduce((n, r) => n + r.distanceM, 0) / 100) / 10;
  const note = byId.get(`${weekOf}-note`)?.note;
  return { weekOf, season: s, sessions, extras, plannedKm, actualKm, ...(note ? { note } : {}) };
}

// ---- validating what the runner sends ----

export interface PlanInput {
  races?: unknown;
  blackouts?: unknown;
  startKm?: unknown;
  startLongKm?: unknown;
  ref10kS?: unknown;
  /** Left out: stays as it is; null removes it. */
  checkpoint?: unknown;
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
      // a form that does not know the flag keeps it
      const running = x.running ?? prev?.blackouts.find((y) => y.from === x.from && y.to === x.to)?.running;
      blackouts.push({ from: x.from, to: x.to, ...(running === true ? { running: true } : {}), ...(typeof x.label === 'string' && x.label.trim() ? { label: x.label.trim().slice(0, 60) } : {}) });
    }
  }
  const startKm = Number(b.startKm);
  const startLongKm = Number(b.startLongKm);
  if (!Number.isFinite(startKm) || startKm < 0 || startKm > 150) return 'Weekly km must be between 0 and 150.';
  if (!Number.isFinite(startLongKm) || startLongKm < 0 || startLongKm > 45) return 'Longest run must be between 0 and 45 km.';
  let ref10kS: number | undefined;
  if (b.ref10kS !== undefined && b.ref10kS !== null && b.ref10kS !== '') {
    ref10kS = Number(b.ref10kS);
    if (!Number.isFinite(ref10kS) || ref10kS < 1500 || ref10kS > 6000) return '10k time must be between 25:00 and 1:40:00.';
    ref10kS = Math.round(ref10kS);
  }
  let checkpoint = prev?.checkpoint;
  if (b.checkpoint === null) checkpoint = undefined;
  else if (b.checkpoint !== undefined) {
    const c = b.checkpoint as Partial<PlanCheckpoint>;
    if (!isIsoDate(c?.from) || mondayOf(c.from) !== c.from) return 'checkpoint.from must be a Monday.';
    if (!num(c.km, 5, 150) || !num(c.longKm, 3, 45)) return 'checkpoint needs km (5–150) and longKm (3–45).';
    checkpoint = { from: c.from, km: c.km as number, longKm: c.longKm as number, ...(c.mondayStart === true ? { mondayStart: true } : {}), ...(c.shortReps === true ? { shortReps: true } : {}) };
  }
  const now = new Date().toISOString();
  return {
    races,
    blackouts,
    // keep the start when only details change, so past weeks stay as they were
    startDate: prev && prev.startDate <= today ? prev.startDate : mondayOf(today),
    startKm: Math.round(startKm),
    startLongKm: Math.round(startLongKm),
    ...(ref10kS ? { ref10kS } : {}),
    ...(checkpoint ? { checkpoint } : {}),
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
}

// ---- validating what the coach writes through the API ----

const INTENSITIES: Intensity[] = ['easy', 'long', 'jog', 'walk', 'steady', 'mp', 'hmp', 'threshold', '10k', '5k', 'stride'];
const SESSION_TYPES: SessionType[] = ['easy', 'long', 'tempo', 'intervals', 'recovery', 'rest', 'cross', 'race', 'strength', 'mobility'];
const KINDS: SessionKind[] = ['run', 'race', 'strength', 'mobility'];
const BLOCK_KINDS: Block['kind'][] = ['warmup', 'main', 'cooldown', 'strides'];

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;

/** A text as a plain string (used as is, in any language) or a template { en, vars }. */
export function parseTxt(x: unknown, max: number): Txt | null {
  if (typeof x === 'string') return x.trim() && x.length <= max ? { en: x.trim() } : null;
  if (isObj(x) && typeof x.en === 'string' && x.en.trim() && x.en.length <= max) {
    if (x.vars === undefined) return { en: x.en };
    if (isObj(x.vars) && Object.values(x.vars).every((v) => typeof v === 'string' || typeof v === 'number')) return { en: x.en, vars: x.vars as Txt['vars'] };
  }
  return null;
}

function parseSegment(x: unknown): Segment | string {
  if (!isObj(x) || !INTENSITIES.includes(x.intensity as Intensity)) return `intensity must be one of ${INTENSITIES.join(', ')}`;
  const hasKm = x.km !== undefined;
  const hasS = x.seconds !== undefined;
  if (hasKm === hasS) return 'a segment needs either km or seconds';
  if (hasKm && !num(x.km, 0.05, 60)) return 'km must be 0.05–60';
  if (hasS && !num(x.seconds, 5, 14_400)) return 'seconds must be 5–14400';
  return { intensity: x.intensity as Intensity, ...(hasKm ? { km: Math.round((x.km as number) * 100) / 100 } : { seconds: Math.round(x.seconds as number) }) };
}

function parseExercise(x: unknown, i: number): Exercise | string {
  if (!isObj(x)) return 'exercise must be an object';
  const name = typeof x.name === 'string' ? x.name.trim().slice(0, 80) : '';
  const reps = parseTxt(x.reps, 80);
  if (!name || !reps || !num(x.sets, 1, 10)) return 'exercise needs name, sets (1–10) and reps';
  const id = typeof x.id === 'string' && /^[a-z0-9-]{1,40}$/.test(x.id) ? x.id : `ex-${i + 1}`;
  const texts = (v: unknown, n: number, len: number) => (Array.isArray(v) && v.length <= n && v.every((y) => typeof y === 'string' && y.trim() && y.length <= len) ? (v as string[]).map((y) => y.trim()) : null);
  const out: Exercise = { id, name, sets: Math.round(x.sets as number), reps, cue: typeof x.cue === 'string' ? x.cue.slice(0, 300) : '', ...(x.weighted === true ? { weighted: true } : {}) };
  if (x.steps !== undefined) {
    const s = texts(x.steps, 8, 400);
    if (!s) return 'exercise steps: at most 8 texts of 400 characters';
    out.steps = s;
  }
  if (x.mistakes !== undefined) {
    const m = texts(x.mistakes, 5, 200);
    if (!m) return 'exercise mistakes: at most 5 texts of 200 characters';
    out.mistakes = m;
  }
  if (x.video !== undefined) {
    if (typeof x.video !== 'string' || !/^https:\/\/[^\s]{4,300}$/.test(x.video)) return 'exercise video: an https link';
    out.video = x.video;
  }
  return out;
}

/** Check a session written by the coach. Distance follows the blocks when there are any. */
export function parseSessionContent(x: unknown): SessionContent | string {
  if (!isObj(x)) return 'session must be an object';
  const kind = (x.kind ?? 'run') as SessionKind;
  if (!KINDS.includes(kind)) return `kind must be one of ${KINDS.join(', ')}`;
  const type = (x.type ?? (kind === 'run' ? 'easy' : kind)) as SessionType;
  if (!SESSION_TYPES.includes(type)) return `type must be one of ${SESSION_TYPES.join(', ')}`;
  const title = parseTxt(x.title, 120);
  if (!title) return 'title is required (max 120 characters)';
  const details: Txt[] = [];
  if (x.details !== undefined) {
    if (!Array.isArray(x.details) || x.details.length > 8) return 'details: at most 8 texts';
    for (const d of x.details) {
      const t = parseTxt(d, 600);
      if (!t) return 'details: texts of at most 600 characters';
      details.push(t);
    }
  }
  const out: SessionContent = { kind, type, title, details };
  if (x.blocks !== undefined) {
    if (!Array.isArray(x.blocks) || !x.blocks.length || x.blocks.length > 20) return 'blocks: 1–20 blocks';
    const blocks: Block[] = [];
    for (const b of x.blocks) {
      if (!isObj(b)) return 'block must be an object';
      const bk = (b.kind ?? 'main') as Block['kind'];
      if (!BLOCK_KINDS.includes(bk)) return `block kind must be one of ${BLOCK_KINDS.join(', ')}`;
      const reps = b.reps === undefined ? 1 : b.reps;
      if (!num(reps, 1, 50)) return 'reps must be 1–50';
      const work = parseSegment(b.work);
      if (typeof work === 'string') return work;
      const block: Block = { kind: bk, reps: Math.round(reps as number), work };
      if (b.rest !== undefined && b.rest !== null) {
        const rest = parseSegment(b.rest);
        if (typeof rest === 'string') return rest;
        block.rest = rest;
      }
      blocks.push(block);
    }
    out.blocks = blocks;
    out.km = half(blocksKm(blocks));
  } else if (x.km !== undefined) {
    if (!num(x.km, 0, 100)) return 'km must be 0–100';
    out.km = Math.round((x.km as number) * 10) / 10;
  }
  if (x.minutes !== undefined) {
    if (!num(x.minutes, 1, 600)) return 'minutes must be 1–600';
    out.minutes = Math.round(x.minutes as number);
  }
  if (x.exercises !== undefined) {
    if (!Array.isArray(x.exercises) || x.exercises.length > 20) return 'exercises: at most 20';
    const ex: Exercise[] = [];
    for (const [i, e] of x.exercises.entries()) {
      const r = parseExercise(e, i);
      if (typeof r === 'string') return r;
      if (ex.some((y) => y.id === r.id)) return `duplicate exercise id ${r.id}`;
      ex.push(r);
    }
    out.exercises = ex;
  }
  if ((kind === 'run' || kind === 'race') && !out.blocks && out.km === undefined) return 'a run needs blocks or km';
  return out;
}
