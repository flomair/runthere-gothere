import { Alert, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Add as AddIcon, DeleteOutlined as DeleteIcon } from '../icons';
import { type Goals, useGoalActions } from '../lib/goals';
import { t } from '../lib/i18n';
import type { TrainingRace } from '../lib/training';
import { parseNum } from './nutrition/look';

/** 7200 → "2:00:00" */
export const clock = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
/** 7200 → "2:00", 3450 → "57:30" */
export const shortClock = (s: number) => (s < 3600 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : s % 60 ? clock(s) : clock(s).slice(0, -3));
/** "1:59", "2:00:00" (hours first) to seconds; NaN if it is not a time. */
export function parseTime(v: string): number {
  const p = v.trim().split(':');
  if (p.length < 2 || p.length > 3 || !p.every((x) => /^\d{1,2}$/.test(x)) || p.slice(1).some((x) => Number(x) > 59)) return NaN;
  // "57:30" for shorter races means minutes and seconds
  if (p.length === 2 && Number(p[0]) >= 10) return Number(p[0]) * 60 + Number(p[1]);
  const [h, m, s = 0] = p.map(Number);
  return h * 3600 + m * 60 + s;
}

export default function GoalsForm({ initial, races, onSaved }: { initial: Goals; races: TrainingRace[]; onSaved: () => void }) {
  const act = useGoalActions();
  const [times, setTimes] = useState(() => races.map((r) => { const g = initial.races.find((x) => x.date === r.date); return { date: r.date, name: r.name, target: g ? clock(g.targetS) : '', dream: g?.dreamS ? clock(g.dreamS) : '', note: g?.note ?? '' }; }));
  const [weight, setWeight] = useState(() => initial.weight.map((w) => ({ by: w.by, kg: String(w.kg).replace('.', ',') })));
  const [floor, setFloor] = useState(initial.floorKg ? String(initial.floorKg).replace('.', ',') : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setTime = (i: number, p: Partial<(typeof times)[number]>) => setTimes((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const setW = (i: number, p: Partial<(typeof weight)[number]>) => setWeight((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (times.some((x) => (x.target && Number.isNaN(parseTime(x.target))) || (x.dream && Number.isNaN(parseTime(x.dream))))) throw new Error(t('Enter times as h:mm:ss, e.g. 1:59:59.'));
      await act.save({
        // goals of races that are no longer in the plan stay as they are
        races: [...initial.races.filter((g) => !races.some((r) => r.date === g.date)), ...times.filter((x) => x.target).map((x) => ({ date: x.date, targetS: parseTime(x.target), dreamS: x.dream ? parseTime(x.dream) : undefined, note: x.note || undefined }))],
        weight: weight.filter((w) => w.by || w.kg).map((w) => ({ by: w.by, kg: parseNum(w.kg) })),
        floorKg: floor ? parseNum(floor) : undefined,
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      {times.length === 0 && <Typography color="text.secondary">{t('Races come from your training plan. Add them there first.')}</Typography>}
      {times.map((x, i) => (
        <Stack key={x.date} spacing={1}>
          <Typography variant="subtitle2">{x.name}</Typography>
          <Stack direction="row" sx={{ gap: 1 }}>
            <TextField size="small" label={t('Target (h:mm:ss)')} value={x.target} onChange={(e) => setTime(i, { target: e.target.value })} sx={{ flex: 1 }} />
            <TextField size="small" label={t('Dream time')} value={x.dream} onChange={(e) => setTime(i, { dream: e.target.value })} sx={{ flex: 1 }} />
          </Stack>
          <TextField size="small" label={t('Note')} value={x.note} onChange={(e) => setTime(i, { note: e.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} />
        </Stack>
      ))}
      <Stack>
        <Typography variant="subtitle2">{t('Weight goals')}</Typography>
        <Typography variant="caption" color="text.secondary">
          {t('Only you and a coach you connect see your weight. About 0.5 kg per week is a good pace while training.')}
        </Typography>
      </Stack>
      {weight.map((w, i) => (
        <Stack key={i} direction="row" sx={{ gap: 1, alignItems: 'center' }}>
          <TextField size="small" type="date" label={t('By')} value={w.by} onChange={(e) => setW(i, { by: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1.3, minWidth: 0 }} />
          <TextField size="small" label="kg" value={w.kg} onChange={(e) => setW(i, { kg: e.target.value })} slotProps={{ htmlInput: { inputMode: 'decimal' } }} sx={{ flex: 1, minWidth: 0 }} />
          <IconButton onClick={() => setWeight((l) => l.filter((_, j) => j !== i))} aria-label={t('Remove')}>
            <DeleteIcon />
          </IconButton>
        </Stack>
      ))}
      {weight.length < 8 && (
        <Button size="small" startIcon={<AddIcon />} onClick={() => setWeight((l) => [...l, { by: '', kg: '' }])} sx={{ alignSelf: 'flex-start' }}>
          {t('Add weight goal')}
        </Button>
      )}
      {weight.length > 0 && <TextField size="small" label={t('Lower limit (kg)')} helperText={t('Below this the app tells you to eat more.')} value={floor} onChange={(e) => setFloor(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />}
      {error && <Alert severity="error">{error}</Alert>}
      <Button variant="contained" onClick={save} loading={busy} sx={{ alignSelf: 'flex-start' }}>
        {t('Save')}
      </Button>
    </Stack>
  );
}
