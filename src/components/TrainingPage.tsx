import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  ListItemText,
  Menu,
  MenuItem,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Add as AddIcon, ArrowBack as ArrowBackIcon, CalendarMonthOutlined as CalendarIcon, Check as CheckIcon, ChevronLeft, ChevronRight, DeleteOutlined as DeleteIcon, FitnessCenter as StrengthIcon, Replay as UndoIcon, SettingsOutlined as SettingsIcon, SkipNext as SkipIcon, SwapHoriz as MoveIcon } from '../icons';
import { formatDate, formatDuration, formatKm, formatPace, todayIso } from '../lib/format';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import {
  type Exercise,
  type Phase,
  type PlanSuggestion,
  type RaceDistance,
  type SeasonWeek,
  type SessionType,
  type TrainingPlan,
  type TrainingResponse,
  type TrainingSession,
  type TrainingWeek,
  type Txt,
  RACE_DISTANCES,
  addDays,
  mondayOf,
  savePlan,
  useSessionActions,
  useTraining,
} from '../lib/training';
import { ROUNDED } from '../theme';
import { AnimatedBar } from './motion';

export const tx = (x: Txt) => t(x.en, x.vars);
const km = (n: number) => formatKm(n * 1000, n % 1 ? 1 : 0);

export const LOOK: Record<SessionType, { color: string; label: string }> = {
  easy: { color: '#149A80', label: 'Easy' },
  long: { color: '#5B5BF0', label: 'Long run' },
  tempo: { color: '#C2477A', label: 'Tempo' },
  intervals: { color: '#C98F12', label: 'Intervals' },
  recovery: { color: '#5C7A29', label: 'Recovery' },
  rest: { color: '#8A94A3', label: 'Rest' },
  cross: { color: '#3D6FA8', label: 'Cross' },
  race: { color: '#D9534F', label: 'Race' },
  strength: { color: '#7B5CF0', label: 'Strength' },
  mobility: { color: '#3D8FA8', label: 'Mobility' },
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

const DISTANCE: Record<RaceDistance, string> = { '5k': '5 km', '10k': '10 km', half: 'Half marathon', marathon: 'Marathon' };

/** Training: today's sessions first, then the week, the plan in the background. */
export default function TrainingPage() {
  const [weekOf, setWeekOf] = useState<string | undefined>(undefined);
  const { data, isLoading, error } = useTraining(weekOf);
  const [editing, setEditing] = useState(false);
  const today = todayIso();

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <IconButton onClick={() => navigate('/')} aria-label="back">
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1, fontFamily: ROUNDED, fontWeight: 800 }}>
          {t('Training')}
        </Typography>
        {data?.plan && (
          <IconButton onClick={() => setEditing(true)} aria-label={t('Edit plan')}>
            <SettingsIcon />
          </IconButton>
        )}
      </Stack>
      {isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />}
      {error && <Alert severity="error">{error.message}</Alert>}
      {data && !data.plan && <PlanCard suggestion={data.suggestion} />}
      {data?.plan && data.week && (
        <>
          <SeasonHeader season={data.week.season} plan={data.plan} />
          <WeekView key={data.week.weekOf} week={data.week} today={today} onWeek={(w) => setWeekOf(w === mondayOf(today) ? undefined : w)} />
        </>
      )}
      {data?.plan && !data.week?.season && <Alert severity="info">{t('This week is outside your plan. Add your next race to keep going.')}</Alert>}
      <Dialog open={editing} onClose={() => setEditing(false)} fullWidth maxWidth="sm">
        <DialogTitle>{t('Edit plan')}</DialogTitle>
        <DialogContent>{data?.plan && <PlanForm initial={data.plan} onSaved={() => setEditing(false)} />}</DialogContent>
      </Dialog>
    </Stack>
  );
}

function SeasonHeader({ season, plan }: { season: SeasonWeek | null; plan: TrainingPlan }) {
  if (!season) return null;
  const next = season.race ?? plan.races.find((r) => r.date >= season.weekOf);
  return (
    <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
      <Chip label={t(PHASE[season.phase])} color="primary" />
      {season.deload && <Chip label={t('Lighter week')} variant="outlined" />}
      {next && season.weeksToRace !== undefined && season.weeksToRace > 0 && (
        <Typography variant="body2" color="text.secondary">
          {t(season.weeksToRace === 1 ? '1 week to {race}' : '{n} weeks to {race}', { n: season.weeksToRace, race: next.name })}
        </Typography>
      )}
    </Stack>
  );
}

function WeekView({ week, today, onWeek }: { week: TrainingWeek; today: string; onWeek: (w: string) => void }) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week.weekOf, i)), [week.weekOf]);
  const [day, setDay] = useState(() => (days.includes(today) ? today : days[0]));
  const [err, setErr] = useState<string | null>(null);
  const act = useSessionActions();
  const run = (s: TrainingSession, p: Parameters<typeof act>[1]) => act(s, p).catch((e: Error) => setErr(e.message));
  const onDay = week.sessions.filter((s) => s.date === day);
  const extra = week.extras.find((e) => e.date === day);
  const counted = week.sessions.filter((s) => s.kind !== 'mobility');
  const done = counted.filter((s) => s.status === 'done').length;

  return (
    <>
      <Card>
        <CardContent sx={{ pb: '12px !important' }}>
          <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
            <IconButton size="small" onClick={() => onWeek(addDays(week.weekOf, -7))} aria-label={t('Previous week')}>
              <ChevronLeft />
            </IconButton>
            <Typography sx={{ flexGrow: 1, textAlign: 'center', fontWeight: 700 }}>
              {days.includes(today) ? t('This week') : t('Week of {week}', { week: formatDate(week.weekOf, { day: 'numeric', month: 'short' }) })}
            </Typography>
            <IconButton size="small" onClick={() => onWeek(addDays(week.weekOf, 7))} aria-label={t('Next week')}>
              <ChevronRight />
            </IconButton>
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
            {days.map((d) => {
              const ses = week.sessions.filter((s) => s.date === d);
              const sel = d === day;
              return (
                <ButtonBase
                  key={d}
                  onClick={() => setDay(d)}
                  aria-pressed={sel}
                  sx={{
                    flexDirection: 'column',
                    py: 0.75,
                    borderRadius: '12px',
                    border: 2,
                    borderColor: sel ? 'primary.main' : d === today ? 'secondary.main' : 'transparent',
                    bgcolor: sel ? 'action.selected' : 'action.hover',
                    minHeight: 64,
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', color: d === today ? 'secondary.main' : 'text.secondary', lineHeight: 1.2 }}>
                    {formatDate(d, { weekday: 'short' })}
                  </Typography>
                  <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{Number(d.slice(8))}</Typography>
                  <Stack direction="row" sx={{ gap: '3px', mt: 0.25, minHeight: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                    {ses.map((s) => (
                      <Box
                        key={s.id}
                        title={tx(s.title)}
                        sx={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          bgcolor: s.status === 'done' ? LOOK[s.type].color : 'transparent',
                          border: 2,
                          borderColor: LOOK[s.type].color,
                          opacity: s.status === 'skipped' ? 0.3 : 1,
                        }}
                      />
                    ))}
                  </Stack>
                </ButtonBase>
              );
            })}
          </Box>
        </CardContent>
      </Card>

      <Stack spacing={1.5}>
        <Typography variant="h6" sx={{ fontFamily: ROUNDED, fontWeight: 800 }}>
          {day === today ? t('Today') : formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}
        </Typography>
        {onDay.length === 0 && !extra && <Typography color="text.secondary">{t('Rest day. Walk, stretch, sleep well.')}</Typography>}
        {onDay.map((s) => (
          <SessionCard key={s.id} s={s} days={days} onChange={(p) => run(s, p)} />
        ))}
        {extra && (
          <Alert severity="success" icon={<CheckIcon />}>
            {t('Extra run: {km} in {time}', { km: km(extra.km), time: formatDuration(extra.movingTimeS) })}
          </Alert>
        )}
      </Stack>

      <Card>
        <CardContent>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>
            {t('Week so far')}
          </Typography>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, mb: 1 }}>
            <Typography sx={{ fontWeight: 800, fontSize: '1.5rem' }}>{km(week.actualKm)}</Typography>
            <Typography color="text.secondary">{t('of {km} planned', { km: km(week.plannedKm) })}</Typography>
          </Stack>
          <AnimatedBar value={week.plannedKm ? Math.min(1, week.actualKm / week.plannedKm) : 0} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {t('{done} of {total} sessions done', { done, total: counted.length })}
          </Typography>
        </CardContent>
      </Card>
      <Snackbar open={!!err} autoHideDuration={6000} onClose={() => setErr(null)}>
        <Alert severity="error" onClose={() => setErr(null)} variant="filled">
          {err}
        </Alert>
      </Snackbar>
    </>
  );
}

export function SessionCard({ s, days, onChange, compact }: { s: TrainingSession; days: string[]; onChange: (p: { status?: 'done' | 'skipped' | null; date?: string | null; done?: string[]; weights?: Record<string, number> }) => void; compact?: boolean }) {
  const look = LOOK[s.type];
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const manual = s.status !== 'planned' && !(s.status === 'done' && s.actual);
  const total = s.exercises?.length ?? 0;
  return (
    <Card variant="outlined" sx={{ position: 'relative', overflow: 'hidden', opacity: s.status === 'skipped' ? 0.6 : 1, '&::before': { content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, bgcolor: look.color } }}>
      <CardContent sx={{ pl: 2.5 }}>
        <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 0.5 }}>
          <Chip size="small" label={t(look.label)} sx={{ bgcolor: look.color, color: '#fff', height: 22 }} />
          {s.minutes && <Typography variant="caption" color="text.secondary">{t('{n} min', { n: s.minutes })}</Typography>}
          {s.movedFrom && <Typography variant="caption" color="text.secondary">{t('moved from {day}', { day: formatDate(s.movedFrom, { weekday: 'short' }) })}</Typography>}
          <Box sx={{ flexGrow: 1 }} />
          {s.status === 'done' && <Chip size="small" color="success" icon={<CheckIcon />} label={t('Session done')} />}
          {s.status === 'skipped' && <Chip size="small" label={t('Skipped')} />}
        </Stack>
        <Typography variant="h6" sx={{ fontSize: '1.1rem', fontWeight: 700, lineHeight: 1.3 }}>
          {tx(s.title)}
        </Typography>
        {!compact && (
          <Stack spacing={0.5} sx={{ mt: 0.75 }}>
            {s.details.map((d, i) => (
              <Typography key={i} variant="body2" color={i ? 'text.secondary' : 'text.primary'}>
                {tx(d)}
              </Typography>
            ))}
          </Stack>
        )}
        {s.actual && (
          <Alert severity="success" icon={<CheckIcon />} sx={{ mt: 1.25, py: 0 }}>
            {t('Strava: {km} in {time} ({pace})', { km: km(s.actual.km), time: formatDuration(s.actual.movingTimeS), pace: s.actual.km ? formatPace(s.actual.movingTimeS / s.actual.km) : '–' })}
          </Alert>
        )}
        {!compact && s.exercises && (
          <Box sx={{ mt: 1.25 }}>
            <Typography variant="caption" color="text.secondary">
              {t('{done} of {total} exercises', { done: s.doneExercises.length, total })}
            </Typography>
            {s.exercises.map((e) => (
              <ExerciseRow
                key={e.id}
                e={e}
                done={s.doneExercises.includes(e.id)}
                kg={s.weights[e.id]}
                onToggle={(v) => onChange({ done: v ? [...s.doneExercises, e.id] : s.doneExercises.filter((x) => x !== e.id) })}
                onKg={(v) => onChange({ weights: { ...s.weights, [e.id]: v } })}
              />
            ))}
          </Box>
        )}
        {!compact && (
          <Stack direction="row" sx={{ gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
            {s.status === 'planned' && (
              <Button size="small" variant="contained" startIcon={<CheckIcon />} onClick={() => onChange(total ? { done: s.exercises!.map((e) => e.id) } : { status: 'done' })}>
                {t('Mark done')}
              </Button>
            )}
            {s.status === 'planned' && (
              <Button size="small" startIcon={<SkipIcon />} onClick={() => onChange({ status: 'skipped' })}>
                {t('Skip')}
              </Button>
            )}
            {manual && (
              <Button size="small" startIcon={<UndoIcon />} onClick={() => onChange(total ? { status: null, done: [] } : { status: null })}>
                {t('Undo')}
              </Button>
            )}
            {s.kind !== 'race' && (
              <Button size="small" startIcon={<MoveIcon />} onClick={(e) => setAnchor(e.currentTarget)}>
                {t('Move')}
              </Button>
            )}
          </Stack>
        )}
        <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
          {days
            .filter((d) => d !== s.date)
            .map((d) => (
              <MenuItem
                key={d}
                onClick={() => {
                  setAnchor(null);
                  onChange({ date: d === (s.movedFrom ?? s.date) ? null : d });
                }}
              >
                <ListItemText primary={formatDate(d, { weekday: 'long', day: 'numeric', month: 'short' })} secondary={d === s.movedFrom ? t('planned day') : undefined} />
              </MenuItem>
            ))}
        </Menu>
      </CardContent>
    </Card>
  );
}

function ExerciseRow({ e, done, kg, onToggle, onKg }: { e: Exercise; done: boolean; kg?: number; onToggle: (v: boolean) => void; onKg: (v: number) => void }) {
  const [val, setVal] = useState(kg ? String(kg) : '');
  useEffect(() => setVal(kg ? String(kg) : ''), [kg]);
  const reps = tx(e.reps);
  return (
    <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 0.5, py: 0.5, borderTop: 1, borderColor: 'divider' }}>
      <Checkbox checked={done} onChange={(_, v) => onToggle(v)} sx={{ mt: -0.5 }} slotProps={{ input: { 'aria-label': t(e.name) } }} />
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600, textDecoration: done ? 'line-through' : 'none' }}>{t(e.name)}</Typography>
        <Typography variant="body2">{e.sets > 1 ? `${e.sets} × ${reps}` : reps}</Typography>
        <Typography variant="caption" color="text.secondary">
          {t(e.cue)}
        </Typography>
      </Box>
      {e.weighted && (
        <TextField
          size="small"
          type="number"
          value={val}
          onChange={(ev) => setVal(ev.target.value)}
          onBlur={() => {
            const n = Number(val.replace(',', '.'));
            if (Number.isFinite(n) && n >= 0 && n <= 200 && n !== (kg ?? 0)) onKg(n);
          }}
          sx={{ width: 92, flexShrink: 0 }}
          slotProps={{ input: { endAdornment: <InputAdornment position="end">kg</InputAdornment> }, htmlInput: { min: 0, max: 200, step: 0.5, inputMode: 'decimal', 'aria-label': t('Weight in kg') } }}
        />
      )}
    </Stack>
  );
}

function PlanCard({ suggestion }: { suggestion?: PlanSuggestion }) {
  return (
    <Card>
      <CardContent>
        <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center', mb: 1.5 }}>
          <StrengthIcon color="primary" fontSize="large" />
          <Box>
            <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
              {t('Plan your training')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('Add your races. You get a plan week by week: four runs, two home strength sessions and mobility, matched with your Strava runs.')}
            </Typography>
          </Box>
        </Stack>
        <PlanForm suggestion={suggestion} />
      </CardContent>
    </Card>
  );
}

type RaceRow = { name: string; date: string; distance: RaceDistance };
type HolidayRow = { from: string; to: string; label: string };

function PlanForm({ initial, suggestion, onSaved }: { initial?: TrainingPlan; suggestion?: PlanSuggestion; onSaved?: () => void }) {
  const qc = useQueryClient();
  const [races, setRaces] = useState<RaceRow[]>(() => initial?.races ?? (suggestion?.races.length ? suggestion.races : [{ name: '', date: '', distance: 'half' }]));
  const [holidays, setHolidays] = useState<HolidayRow[]>(() => (initial?.blackouts ?? []).map((b) => ({ from: b.from, to: b.to, label: b.label ?? '' })));
  const [startKm, setStartKm] = useState(String(initial?.startKm ?? suggestion?.startKm ?? 15));
  const [startLongKm, setStartLongKm] = useState(String(initial?.startLongKm ?? suggestion?.startLongKm ?? 8));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setRace = (i: number, p: Partial<RaceRow>) => setRaces((l) => l.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const setHoliday = (i: number, p: Partial<HolidayRow>) => setHolidays((l) => l.map((r, j) => (j === i ? { ...r, ...p } : r)));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r: TrainingResponse = await savePlan({ races, blackouts: holidays.map((h) => ({ from: h.from, to: h.to, label: h.label })), startKm: Number(startKm), startLongKm: Number(startLongKm) });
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
