import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Check as CheckIcon, FitnessCenter, SelfImprovement } from '../../icons';
import { formatDate } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type SessionPatch, type SessionType, type TrainingSession, addDays, mondayOf, useTrainingAhead } from '../../lib/training';
import { C, DISPLAY } from '../../theme';
import WorkoutSheet from './WorkoutSheet';
import { kmText, tx } from './look';

const BAR = 56;
/** One colour and one word per kind of run; the word keeps it readable without the colour. */
const EASY = { label: 'Easy', color: 'color-mix(in srgb, var(--rtgt-run) 42%, var(--mui-palette-background-paper))' };
const FAST = { label: 'Fast', color: 'var(--rtgt-accent)' };
const KIND: Partial<Record<SessionType, { label: string; color: string }>> = {
  easy: EASY,
  recovery: EASY,
  long: { label: 'Long', color: 'var(--rtgt-run)' },
  tempo: FAST,
  intervals: FAST,
  race: { label: 'Race', color: '#FFC933' },
};

/** The next 14 days from today as two rows of bars: height = distance, colour = kind of run, dumbbell = strength. */
export default function AheadStrip({ today, refPace, onChange }: { today: string; refPace?: number; onChange: (s: TrainingSession, p: SessionPatch) => void }) {
  const { data } = useTrainingAhead(today);
  const [openId, setOpenId] = useState<string | null>(null);
  const sessions = data?.weeks.flatMap((w) => w.sessions) ?? [];
  if (!sessions.length) return null;
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const on = (d: string) => sessions.filter((s) => s.date === d && s.status !== 'skipped');
  const runOf = (d: string) => on(d).find((s) => s.kind === 'run' || s.kind === 'race');
  // a race would flatten all other bars
  const max = Math.max(8, ...days.map((d) => (runOf(d)?.kind === 'run' ? (runOf(d)?.km ?? 0) : 0)));
  const open = sessions.find((s) => s.id === openId) ?? null;
  const total = days.reduce((n, d) => n + (runOf(d)?.km ?? 0), 0);

  return (
    <Box sx={{ borderBottom: 1, borderColor: 'divider', pb: 2.5 }}>
      <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, mb: 1 }}>
        <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.4rem', flexGrow: 1 }}>
          {t('The next two weeks')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {kmText(total)}
        </Typography>
      </Stack>
      {[0, 7].map((from) => (
        <Box key={from} sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', mt: from ? 2 : 0 }}>
          {days.slice(from, from + 7).map((d) => {
            const all = on(d);
            const run = runOf(d);
            const strength = all.find((s) => s.kind === 'strength');
            const first = run ?? strength ?? all[0];
            const kind = run && (KIND[run.type] ?? EASY);
            const label = kind ? t(kind.label) : strength ? t('Strength') : first ? t('Stretch') : t('Off');
            const km = run?.actual?.km ?? run?.km;
            const Icon = strength ? FitnessCenter : SelfImprovement;
            return (
              <ButtonBase
                key={d}
                disabled={!first}
                onClick={() => first && setOpenId(first.id)}
                aria-label={`${formatDate(d, { weekday: 'long', day: 'numeric', month: 'short' })}: ${all.length ? all.map((s) => `${tx(s.title)}${s.km ? `, ${kmText(s.km)}` : ''}`).join(' · ') : t('Rest day')}`}
                sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', borderRadius: 1, minWidth: 0 }}
              >
                <Stack sx={{ height: BAR + 20, width: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
                  {run && kind ? (
                    <>
                      <Typography sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '0.95rem', lineHeight: '20px' }}>{km ? kmText(km).replace(/\s?km$/, '') : ''}</Typography>
                      <Box sx={{ width: '68%', maxWidth: 48, height: Math.max(10, Math.min(1, (km ?? 0) / max) * BAR), borderRadius: '4px 4px 0 0', bgcolor: kind.color, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', color: C.ink }}>
                        {run.status === 'done' && <CheckIcon sx={{ fontSize: 14, mb: 0.25 }} />}
                      </Box>
                    </>
                  ) : first ? (
                    <Icon sx={{ fontSize: 18, mb: 0.75, color: strength ? 'text.primary' : 'text.secondary' }} />
                  ) : null}
                </Stack>
                <Box sx={{ width: '100%', borderTop: 1, borderColor: 'divider', pt: 0.5, textAlign: 'center' }}>
                  <Typography noWrap sx={{ fontSize: '0.75rem', lineHeight: 1.3, fontWeight: first && first.kind !== 'mobility' ? 600 : 400, color: first && first.kind !== 'mobility' ? 'text.primary' : 'text.secondary' }}>{label}</Typography>
                  <Box sx={{ height: 15, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>{run && strength && <FitnessCenter sx={{ fontSize: 12 }} />}</Box>
                  <Box component="span" sx={{ display: 'inline-block', fontSize: '0.75rem', lineHeight: 1.5, whiteSpace: 'nowrap', borderRadius: '3px', px: 0.5, color: d === today ? C.onAccent : 'text.secondary', bgcolor: d === today ? C.accent : 'transparent', fontWeight: d === today ? 600 : 400 }}>
                    {formatDate(d, { weekday: 'short' }).replace('.', '')} {Number(d.slice(8))}.
                  </Box>
                </Box>
              </ButtonBase>
            );
          })}
        </Box>
      ))}
      <WorkoutSheet s={open} days={open ? Array.from({ length: 7 }, (_, i) => addDays(mondayOf(open.date), i)) : []} ref10kS={refPace} onClose={() => setOpenId(null)} onChange={onChange} />
    </Box>
  );
}
