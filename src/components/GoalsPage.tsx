import { Alert, Badge, Box, Button, ButtonBase, Card, CardContent, Chip, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography } from '@mui/material';
import { type ReactNode, useState } from 'react';
import { CardGiftcardOutlined as GiftIcon, ChevronRight, DeleteOutlined as DeleteIcon, EditOutlined as EditIcon } from '../icons';
import { formatDate, formatPace, todayIso } from '../lib/format';
import { type Goals, type WeightEntry, OFFICIAL_KM, nextMilestone, useGoalActions, useGoals, weeklyMeans, weightHint } from '../lib/goals';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { mealMacros, useNutrition } from '../lib/nutrition';
import { type TrainingPlan, mondayOf, useTraining } from '../lib/training';
import { BLUE, CORAL, DISPLAY } from '../theme';
import { Bib, PageBand } from './Bib';
import GoalsForm, { shortClock } from './GoalsForm';
import JourneyList from './JourneyList';
import { usePlayCount } from './PlayStrip';
import { AnimatedBar } from './motion';
import { n1, parseNum } from './nutrition/look';
import { kmText } from './training/look';

const day = (d: string) => formatDate(d, { day: 'numeric', month: 'short', year: 'numeric' });
const kg = (x: number) => `${n1(x)} kg`;

/** Goals from every area on one page: races, this week, weight, then journeys and challenges. */
export default function GoalsPage() {
  const { data, isLoading, error } = useGoals();
  const training = useTraining();
  const [editing, setEditing] = useState(false);
  const plan = training.data?.plan ?? null;

  return (
    <Stack spacing={2}>
      <PageBand
        title={t('Goals')}
        right={
          data && (
            <Button size="small" color="inherit" startIcon={<EditIcon />} onClick={() => setEditing(true)} sx={{ mr: -1 }}>
              {t('Edit')}
            </Button>
          )
        }
      >
        {data && <Races plan={plan} goals={data.goals} onEdit={() => setEditing(true)} />}
      </PageBand>
      {isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />}
      {error && <Alert severity="error">{error.message}</Alert>}
      {data && (
        <>
          <ThisWeek />
          <Weight goals={data.goals} weights={data.weights} onEdit={() => setEditing(true)} />
        </>
      )}
      <PlayLink />
      <Box sx={{ pt: 1 }}>
        <JourneyList />
      </Box>
      <Dialog open={editing} onClose={() => setEditing(false)} fullWidth maxWidth="sm">
        <DialogTitle>{t('Edit goals')}</DialogTitle>
        <DialogContent>{data && <GoalsForm initial={data.goals} races={plan?.races ?? []} onSaved={() => setEditing(false)} />}</DialogContent>
      </Dialog>
    </Stack>
  );
}

function Races({ plan, goals, onEdit }: { plan: TrainingPlan | null; goals: Goals; onEdit: () => void }) {
  const today = todayIso();
  const races = (plan?.races ?? []).filter((r) => r.date >= today);
  if (!races.length)
    return plan ? null : (
      <Card>
        <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Typography sx={{ flexGrow: 1 }}>{t('Training for a race? Get a plan with daily sessions.')}</Typography>
          <Button onClick={() => navigate('/training')}>{t('Set up')}</Button>
        </CardContent>
      </Card>
    );
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: races.length > 1 ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: 1.5, rowGap: 2 }}>
      {races.map((r) => {
        const g = goals.races.find((x) => x.date === r.date);
        const days = Math.round((Date.parse(r.date) - Date.parse(today)) / 86_400_000);
        return (
          <Bib
            key={r.date}
            small={races.length > 1}
            onClick={onEdit}
            name={r.name}
            value={g ? shortClock(g.targetS) : '–:–'}
            left={formatDate(r.date, { day: 'numeric', month: 'short' })}
            right={days === 0 ? t('Today') : t(days === 1 ? '1 day' : '{n} days', { n: days })}
            note={g ? [formatPace(g.targetS / OFFICIAL_KM[r.distance]), g.dreamS ? t('Dream: {time}', { time: shortClock(g.dreamS) }) : '', g.note].filter(Boolean).join(' · ') : t('Set a target time')}
          />
        );
      })}
    </Box>
  );
}

function Line({ label, value, share, color, onClick }: { label: string; value: string; share: number; color: string; onClick: () => void }) {
  return (
    <ButtonBase onClick={onClick} sx={{ display: 'block', width: '100%', textAlign: 'left', borderRadius: 1 }}>
      <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, mb: 0.5 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, flexGrow: 1 }}>
          {label}
        </Typography>
        <Typography variant="body2">{value}</Typography>
      </Stack>
      <AnimatedBar value={share * 100} height={14} color={color} />
    </ButtonBase>
  );
}

/** Training and nutrition side by side: runs, strength, days with enough protein. */
function ThisWeek() {
  const today = todayIso();
  const { data } = useTraining();
  const nut = useNutrition(mondayOf(today));
  const week = data?.week;
  const s = nut.data?.settings;
  if (!week && !s) return null;
  const strength = week?.sessions.filter((x) => x.kind === 'strength') ?? [];
  const done = strength.filter((x) => x.status === 'done').length;
  const protein = new Map<string, number>();
  if (s && nut.data) for (const m of nut.data.meals.filter((x) => x.eaten)) protein.set(m.date, (protein.get(m.date) ?? 0) + mealMacros(m, s.people[0], s.people, nut.recipes, nut.foods).protein);
  const good = s ? [...protein.values()].filter((x) => x >= s.protein * 0.9).length : 0;
  const of = (a: string | number, b: string | number) => t('{a} of {b}', { a, b });
  return (
    <Card>
      <CardContent>
        <Stack spacing={1.75}>
          <Typography sx={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: '1.35rem', lineHeight: 1.2 }}>{t('This week')}</Typography>
          {week && <Line label={t('Kilometres')} value={of(kmText(week.actualKm), kmText(week.plannedKm))} share={week.plannedKm ? week.actualKm / week.plannedKm : 0} color={BLUE} onClick={() => navigate('/training')} />}
          {strength.length > 0 && <Line label={t('Strength')} value={of(done, strength.length)} share={done / strength.length} color="var(--rtgt-strength)" onClick={() => navigate('/training')} />}
          {s && <Line label={t('Days with enough protein')} value={of(good, 7)} share={good / 7} color={CORAL} onClick={() => navigate('/nutrition')} />}
        </Stack>
      </CardContent>
    </Card>
  );
}

function Weight({ goals, weights, onEdit }: { goals: Goals; weights: WeightEntry[]; onEdit: () => void }) {
  const today = todayIso();
  const act = useGoalActions();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const means = weeklyMeans(weights);
  const now = means.at(-1);
  const next = nextMilestone(goals.weight, today);
  const start = means[0];
  const share = now && next && start && start.kg > next.kg ? (start.kg - now.kg) / (start.kg - next.kg) : 0;
  const hint = weightHint(means, goals.floorKg);
  const entry = weights.find((w) => w.id === today);
  const run = async (p: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await p();
      setValue('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  let body: ReactNode;
  if (!goals.weight.length && !weights.length)
    body = (
      <Typography variant="body2" color="text.secondary">
        {t('Optional: set weight goals and follow the weekly average.')}{' '}
        <Button size="small" onClick={onEdit}>
          {t('Set up')}
        </Button>
      </Typography>
    );
  else
    body = (
      <>
        <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1 }}>
          <Typography sx={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: '2.07rem', flexGrow: 1 }}>{now ? kg(now.kg) : '–'}</Typography>
          {next && (
            <Typography variant="body2">
              {t('Goal: {kg} by {date}', { kg: kg(next.kg), date: formatDate(next.by, { day: 'numeric', month: 'short' }) })}
            </Typography>
          )}
        </Stack>
        {next && now && <AnimatedBar value={Math.max(0, Math.min(1, share)) * 100} height={14} color={CORAL} />}
        <Typography variant="caption" color="text.secondary">
          {now ? t(now.n === 1 ? 'From 1 reading this week. The average counts from 3 readings on.' : now.n < 3 ? 'From {n} readings this week. The average counts from 3 readings on.' : 'Weekly average of {n} readings', { n: now.n }) : t('No reading yet. Weigh yourself in the morning before breakfast.')}
        </Typography>
        {goals.weight.length > 1 && (
          <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap' }}>
            {goals.weight.map((m) => (
              <Chip key={m.by} size="small" variant={m === next ? 'filled' : 'outlined'} label={`${formatDate(m.by, { day: 'numeric', month: 'short' })}: ${kg(m.kg)}`} />
            ))}
          </Stack>
        )}
        {hint === 'too-fast' && <Alert severity="warning">{t('You are losing weight quickly. Eat a bit more, especially on running days, so that recovery and muscles keep up.')}</Alert>}
        {hint === 'below-floor' && <Alert severity="warning">{t('You are below your lower limit. Eat more, and talk to a doctor if the weight keeps falling.')}</Alert>}
      </>
    );
  return (
    <Card>
      <CardContent>
        <Stack spacing={1.25}>
          <Typography sx={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: '1.35rem', lineHeight: 1.2 }}>{t('Weight')}</Typography>
          {body}
          {(goals.weight.length > 0 || weights.length > 0) && (
            <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
              <TextField size="small" label={entry ? t('Today: {kg}', { kg: kg(entry.kg) }) : t('Weight today (kg)')} value={value} onChange={(e) => setValue(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} sx={{ flexGrow: 1 }} />
              <Button variant="outlined" loading={busy} disabled={!(parseNum(value) > 0)} onClick={() => void run(() => act.logWeight(today, parseNum(value)))}>
                {t('Save')}
              </Button>
            </Stack>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          {weights.length > 0 && (
            <Button size="small" onClick={() => setAll(!all)} sx={{ alignSelf: 'flex-start' }}>
              {all ? t('Hide readings') : t('Show readings')}
            </Button>
          )}
          {all &&
            [...weights].reverse().slice(0, 30).map((w) => (
              <Stack key={w.id} direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                <Typography variant="body2" sx={{ flexGrow: 1 }}>
                  {day(w.id)}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {kg(w.kg)}
                </Typography>
                <IconButton size="small" onClick={() => void run(() => act.removeWeight(w.id))} aria-label={t('Delete')}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>
            ))}
        </Stack>
      </CardContent>
    </Card>
  );
}

function PlayLink() {
  const n = usePlayCount();
  return (
    <Card>
      <ButtonBase onClick={() => navigate('/play')} sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', textAlign: 'left', gap: 1.75, p: 2 }}>
        <Badge color="error" badgeContent={n}>
          <GiftIcon color="secondary" />
        </Badge>
        <Typography sx={{ fontWeight: 700, flexGrow: 1 }}>{t('Challenges & gifts')}</Typography>
        <ChevronRight fontSize="small" color="action" />
      </ButtonBase>
    </Card>
  );
}
