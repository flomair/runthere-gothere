import type { SvgIconProps } from '@mui/material';
import type { ComponentType } from 'react';
import { DirectionsRun, FitnessCenter, SelfImprovement, SportsScore } from '../../icons';
import { formatKm, formatPace } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type Block, type Intensity, type Phase, type SessionKind, type SessionType, type TrainingSession, type Txt, blocksMinutes, paceRange } from '../../lib/training';

export const tx = (x: Txt) => t(x.en, x.vars);
export const kmText = (n: number) => formatKm(n * 1000, n % 1 ? 1 : 0);

/** Colour (and text on it) and name per session type: easy runs, fast sessions and strength follow the colour scheme, races are yellow. */
export const LOOK: Record<SessionType, { color: string; on: string; label: string }> = {
  easy: { color: 'var(--rtgt-run)', on: 'var(--rtgt-on-run)', label: 'Easy' },
  long: { color: 'var(--rtgt-run)', on: 'var(--rtgt-on-run)', label: 'Long run' },
  tempo: { color: 'var(--rtgt-accent)', on: 'var(--rtgt-on-accent)', label: 'Tempo' },
  intervals: { color: 'var(--rtgt-accent)', on: 'var(--rtgt-on-accent)', label: 'Intervals' },
  recovery: { color: 'color-mix(in srgb, var(--rtgt-run) 40%, var(--mui-palette-background-paper))', on: 'var(--rtgt-ink)', label: 'Recovery' },
  rest: { color: 'color-mix(in srgb, var(--rtgt-ink) 18%, var(--mui-palette-background-paper))', on: 'var(--rtgt-ink)', label: 'Rest' },
  cross: { color: '#5C7A99', on: '#fff', label: 'Cross' },
  race: { color: '#FFC933', on: '#10244A', label: 'Race' },
  strength: { color: 'var(--rtgt-ink)', on: 'var(--mui-palette-background-paper)', label: 'Strength' },
  mobility: { color: 'color-mix(in srgb, var(--rtgt-run) 40%, var(--mui-palette-background-paper))', on: 'var(--rtgt-ink)', label: 'Mobility' },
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
  walk: { label: 'Walk', color: 'color-mix(in srgb, var(--rtgt-ink) 20%, var(--mui-palette-background-paper))', h: 0.18 },
  jog: { label: 'Easy jog', color: 'color-mix(in srgb, var(--rtgt-run) 35%, var(--mui-palette-background-paper))', h: 0.28 },
  easy: { label: 'Easy', color: 'color-mix(in srgb, var(--rtgt-run) 75%, var(--mui-palette-background-paper))', h: 0.42 },
  long: { label: 'Long-run pace', color: 'var(--rtgt-run)', h: 0.48 },
  steady: { label: 'Steady', color: 'color-mix(in srgb, var(--rtgt-run) 80%, var(--rtgt-ink))', h: 0.58 },
  mp: { label: 'Marathon pace', color: 'color-mix(in srgb, var(--rtgt-accent) 50%, var(--mui-palette-background-paper))', h: 0.66 },
  hmp: { label: 'Half-marathon pace', color: 'color-mix(in srgb, var(--rtgt-accent) 75%, var(--mui-palette-background-paper))', h: 0.76 },
  threshold: { label: 'Threshold', color: 'var(--rtgt-accent)', h: 0.84 },
  '10k': { label: '10k pace', color: 'color-mix(in srgb, var(--rtgt-accent) 75%, var(--rtgt-ink))', h: 0.92 },
  '5k': { label: '5k pace', color: 'color-mix(in srgb, var(--rtgt-accent) 55%, var(--rtgt-ink))', h: 1 },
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
