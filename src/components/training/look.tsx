import type { SvgIconProps } from '@mui/material';
import type { ComponentType } from 'react';
import { DirectionsRun, FitnessCenter, SelfImprovement, SportsScore } from '../../icons';
import { formatKm, formatPace } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type Block, type Intensity, type Phase, type SessionKind, type SessionType, type TrainingSession, type Txt, blocksMinutes, paceRange } from '../../lib/training';

export const tx = (x: Txt) => t(x.en, x.vars);
export const kmText = (n: number) => formatKm(n * 1000, n % 1 ? 1 : 0);

/** Colour (and text on it) and name per session type: blue easy, coral fast, navy strength, yellow race. */
export const LOOK: Record<SessionType, { color: string; on: string; label: string }> = {
  easy: { color: '#1B6FC2', on: '#fff', label: 'Easy' },
  long: { color: '#14528F', on: '#fff', label: 'Long run' },
  tempo: { color: '#FF7A5C', on: '#10244A', label: 'Tempo' },
  intervals: { color: '#FF7A5C', on: '#10244A', label: 'Intervals' },
  recovery: { color: '#A9DCF7', on: '#10244A', label: 'Recovery' },
  rest: { color: '#D5DDE8', on: '#10244A', label: 'Rest' },
  cross: { color: '#5C7A99', on: '#fff', label: 'Cross' },
  race: { color: '#FFC933', on: '#10244A', label: 'Race' },
  strength: { color: 'var(--rtgt-strength)', on: 'var(--rtgt-on-strength)', label: 'Strength' },
  mobility: { color: '#A9DCF7', on: '#10244A', label: 'Mobility' },
};

export const KIND_ICON: Record<SessionKind, ComponentType<SvgIconProps>> = {
  run: DirectionsRun,
  race: SportsScore,
  strength: FitnessCenter,
  mobility: SelfImprovement,
};

export const PHASE: Record<Phase, string> = {
  return: 'Getting back into it',
  base: 'Base & threshold',
  specific: 'Race-specific',
  taper: 'Taper',
  race: 'Race week',
  recovery: 'Recovery',
  holiday: 'Holiday',
  maintain: 'Maintenance',
};

/** Effort zones: name, colour and bar height (0–1) in the workout chart. */
export const ZONE: Record<Intensity, { label: string; color: string; h: number }> = {
  walk: { label: 'Walk', color: '#C5D3E0', h: 0.18 },
  jog: { label: 'Easy jog', color: '#A9DCF7', h: 0.28 },
  easy: { label: 'Easy', color: '#4BA3E3', h: 0.42 },
  long: { label: 'Long-run pace', color: '#1B6FC2', h: 0.48 },
  steady: { label: 'Steady', color: '#2F8FB0', h: 0.58 },
  mp: { label: 'Marathon pace', color: '#FFB49F', h: 0.66 },
  hmp: { label: 'Half-marathon pace', color: '#FF967C', h: 0.76 },
  threshold: { label: 'Threshold', color: '#FF7A5C', h: 0.84 },
  '10k': { label: '10k pace', color: '#E8502F', h: 0.92 },
  '5k': { label: '5k pace', color: '#C23A1C', h: 1 },
  stride: { label: 'Strides', color: '#FFC933', h: 1 },
};

/** "6:35–7:16 /km", fast end first. */
export function paceText(i: Intensity, ref10kS?: number): string | null {
  const r = paceRange(i, ref10kS);
  if (!r) return null;
  return `${formatPace(r[1]).split(' ')[0]}–${formatPace(r[0])}`;
}

const dur = (s: number) => (s >= 60 ? t('{n} min', { n: Math.round(s / 60) }) : t('{n} s', { n: s }));
const segText = (km?: number, seconds?: number) => (km !== undefined ? (km < 1 ? `${Math.round(km * 1000)} m` : kmText(km)) : dur(seconds ?? 0));

/** "3 × 8 min", "Warm-up 2 km", "4 × 20 s". */
export function blockTitle(b: Block): string {
  const what = segText(b.work.km, b.work.seconds);
  if (b.kind === 'warmup') return t('Warm-up {what}', { what });
  if (b.kind === 'cooldown') return t('Cool-down {what}', { what });
  return b.reps > 1 ? `${b.reps} × ${what}` : what;
}

export const restText = (b: Block) => (b.rest ? t('{what} {zone} between', { what: segText(b.rest.km, b.rest.seconds), zone: t(ZONE[b.rest.intensity].label) }) : null);

/** The main effort of a run: the hardest part. */
export function mainIntensity(s: TrainingSession): Intensity | null {
  const b = s.blocks;
  if (!b?.length) return null;
  return b.map((x) => x.work.intensity).filter((i) => i !== 'stride').sort((a, c) => ZONE[c].h - ZONE[a].h)[0] ?? 'easy';
}

/** One line under a session: "8 km · 50–55 min" or "25 min · 6 exercises". */
export function sessionMeta(s: TrainingSession, ref10kS?: number): string {
  if (s.blocks && s.km) {
    const [a, b] = blocksMinutes(s.blocks, ref10kS);
    return `${kmText(s.km)} · ${a === b ? t('{n} min', { n: a }) : t('{a}–{b} min', { a, b })}`;
  }
  const parts = [s.minutes ? t('{n} min', { n: s.minutes }) : null, s.exercises ? t('{n} exercises', { n: s.exercises.length }) : null];
  return parts.filter(Boolean).join(' · ');
}
