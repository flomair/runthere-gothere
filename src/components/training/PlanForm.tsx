import { Alert, Box, Button, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Add as AddIcon, CalendarMonthOutlined as CalendarIcon, DeleteOutlined as DeleteIcon } from '../../icons';
import { t } from '../../lib/i18n';
import { type PlanSuggestion, type RaceDistance, type TrainingPlan, type TrainingResponse, RACE_DISTANCES, savePlan } from '../../lib/training';

const DISTANCE: Record<RaceDistance, string> = { '5k': '5 km', '10k': '10 km', half: 'Half marathon', marathon: 'Marathon' };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** "57:30" or "1:02:10" to seconds. */
const parseClock = (v: string): number | null => {
  const p = v.trim().split(':').map(Number);
  if (p.some((n) => !Number.isFinite(n) || n < 0) || p.length < 2 || p.length > 3) return null;
  return p.reduce((acc, n) => acc * 60 + n, 0);
};

type RaceRow = { name: string; date: string; distance: RaceDistance };
type HolidayRow = { from: string; to: string; label: string };

export default function PlanForm({ initial, suggestion, onSaved }: { initial?: TrainingPlan; suggestion?: PlanSuggestion; onSaved?: () => void }) {
  const qc = useQueryClient();
  const [races, setRaces] = useState<RaceRow[]>(() => initial?.races ?? (suggestion?.races.length ? suggestion.races : [{ name: '', date: '', distance: 'half' }]));
  const [holidays, setHolidays] = useState<HolidayRow[]>(() => (initial?.blackouts ?? []).map((b) => ({ from: b.from, to: b.to, label: b.label ?? '' })));
  const [startKm, setStartKm] = useState(String(initial?.startKm ?? suggestion?.startKm ?? 15));
  const [startLongKm, setStartLongKm] = useState(String(initial?.startLongKm ?? suggestion?.startLongKm ?? 8));
  const [ten, setTen] = useState(initial?.ref10kS ? clock(initial.ref10kS) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setRace = (i: number, p: Partial<RaceRow>) => setRaces((l) => l.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const setHoliday = (i: number, p: Partial<HolidayRow>) => setHolidays((l) => l.map((r, j) => (j === i ? { ...r, ...p } : r)));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const ref10kS = ten.trim() ? parseClock(ten) : null;
      if (ten.trim() && !ref10kS) throw new Error(t('Enter the 10k time as mm:ss, e.g. 57:30.'));
      const r: TrainingResponse = await savePlan({ races, blackouts: holidays.map((h) => ({ from: h.from, to: h.to, label: h.label })), startKm: Number(startKm), startLongKm: Number(startLongKm), ref10kS });
      qc.setQueryData(['training', 'current'], r);
      await qc.invalidateQueries({ queryKey: ['training'] });
      onSaved?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Typography variant="subtitle2">{t('Races')}</Typography>
      {races.map((r, i) => (
        <Stack key={i} direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, alignItems: { sm: 'center' } }}>
          <TextField size="small" label={t('Race')} value={r.name} onChange={(e) => setRace(i, { name: e.target.value })} sx={{ flexGrow: 1 }} />
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
            <TextField size="small" type="date" label={t('Date')} value={r.date} onChange={(e) => setRace(i, { date: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flexGrow: 1 }} />
            <TextField size="small" select label={t('Distance')} value={r.distance} onChange={(e) => setRace(i, { distance: e.target.value as RaceDistance })} sx={{ minWidth: 140 }}>
              {RACE_DISTANCES.map((d) => (
                <MenuItem key={d} value={d}>
                  {t(DISTANCE[d])}
                </MenuItem>
              ))}
            </TextField>
            <IconButton onClick={() => setRaces((l) => l.filter((_, j) => j !== i))} disabled={races.length === 1} aria-label={t('Remove')}>
              <DeleteIcon />
            </IconButton>
          </Stack>
        </Stack>
      ))}
      {races.length < 4 && (
        <Button size="small" startIcon={<AddIcon />} onClick={() => setRaces((l) => [...l, { name: '', date: '', distance: 'marathon' }])} sx={{ alignSelf: 'flex-start' }}>
          {t('Add race')}
        </Button>
      )}

      <Box>
        <Typography variant="subtitle2">{t('Holidays')}</Typography>
        <Typography variant="caption" color="text.secondary">
          {t("Weeks with little time to train. Not sure yet? Enter the least convenient dates and move them later; the plan adjusts.")}
        </Typography>
      </Box>
      {holidays.map((h, i) => (
        <Stack key={i} direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, alignItems: { sm: 'center' } }}>
          <TextField size="small" label={t('Label')} value={h.label} onChange={(e) => setHoliday(i, { label: e.target.value })} sx={{ flexGrow: 1 }} />
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
            <TextField size="small" type="date" label={t('From')} value={h.from} onChange={(e) => setHoliday(i, { from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField size="small" type="date" label={t('To')} value={h.to} onChange={(e) => setHoliday(i, { to: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
            <IconButton onClick={() => setHolidays((l) => l.filter((_, j) => j !== i))} aria-label={t('Remove')}>
              <DeleteIcon />
            </IconButton>
          </Stack>
        </Stack>
      ))}
      {holidays.length < 6 && (
        <Button size="small" startIcon={<CalendarIcon />} onClick={() => setHolidays((l) => [...l, { from: '', to: '', label: '' }])} sx={{ alignSelf: 'flex-start' }}>
          {t('Add holiday')}
        </Button>
      )}

      <Typography variant="subtitle2">{t('Where you are now')}</Typography>
      <Stack direction="row" sx={{ gap: 1 }}>
        <TextField size="small" type="number" label={t('km per week')} value={startKm} onChange={(e) => setStartKm(e.target.value)} slotProps={{ htmlInput: { min: 0, max: 150 } }} sx={{ flex: 1 }} />
        <TextField size="small" type="number" label={t('Longest run (km)')} value={startLongKm} onChange={(e) => setStartLongKm(e.target.value)} slotProps={{ htmlInput: { min: 0, max: 45 } }} sx={{ flex: 1 }} />
      </Stack>
      <TextField
        size="small"
        label={t('Current 10k time (mm:ss)')}
        placeholder="57:30"
        value={ten}
        onChange={(e) => setTen(e.target.value)}
        helperText={t('Optional. Your target paces are worked out from it; update it when you get faster.')}
        slotProps={{ htmlInput: { inputMode: 'numeric' } }}
      />
      {suggestion && !initial && (
        <Typography variant="caption" color="text.secondary">
          {t('From Strava: average of the last 4 weeks and the longest run in that time.')}
        </Typography>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <Button variant="contained" onClick={save} loading={busy} sx={{ alignSelf: 'flex-start' }}>
        {initial ? t('Save plan') : t('Create plan')}
      </Button>
    </Stack>
  );
}
