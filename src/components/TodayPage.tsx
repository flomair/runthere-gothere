import { Alert, Box, Button, ButtonBase, CircularProgress, Snackbar, Stack, Switch, Typography } from '@mui/material';
import { type ReactNode, useState } from 'react';
import { Add as AddIcon, ChevronRight } from '../icons';
import { useMe } from '../lib/api';
import { formatDate, todayIso } from '../lib/format';
import { nextMilestone, useGoals, weeklyMeans } from '../lib/goals';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { type Macros, type Meal, SLOTS, ZERO, mealMacros, useNutrition, useNutritionActions } from '../lib/nutrition';
import { useMorningPush } from '../lib/push';
import { type SessionPatch, type TrainingSession, addDays, mondayOf, useSessionActions, useTraining } from '../lib/training';
import { C, DISPLAY } from '../theme';
import { PageBand } from './Bib';
import { AnimatedBar } from './motion';
import { usePlayCount } from './PlayStrip';
import { SessionTile } from './TrainingPage';
import WeighIn from './WeighIn';
import MealDialog from './nutrition/MealDialog';
import MealRow from './nutrition/MealRow';
import { DAY_KIND, SLOT, n0, n1 } from './nutrition/look';
import { dayLabel } from './training/NextCard';
import WorkoutSheet from './training/WorkoutSheet';
import { LOOK, sessionMeta, tx } from './training/look';

const daysTo = (date: string, today: string) => Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

/** Today from every area: sessions, meals against the day's target, weight, open challenges. Everything can be ticked here. */
export default function TodayPage() {
  const today = todayIso();
  const monday = mondayOf(today);
  const training = useTraining();
  const nut = useNutrition(monday);
  const goals = useGoals();
  const gifts = usePlayCount();
  const changeSession = useSessionActions();
  const food = useNutritionActions();
  const [openId, setOpenId] = useState<string | null>(null);
  const [edit, setEdit] = useState<Meal | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fail = (e: Error) => setErr(e.message);

  const plan = training.data?.plan;
  const week = training.data?.week;
  const sessions = week?.sessions.filter((s) => s.date === today) ?? [];
  const next = training.data?.upcoming?.find((s) => s.date > today);
  const change = (s: TrainingSession, p: SessionPatch) => void changeSession(s, p).catch(fail);
  const toggle = (s: TrainingSession) => change(s, s.status === 'planned' ? (s.exercises?.length ? { done: s.exercises.map((e) => e.id) } : { status: 'done' }) : s.exercises?.length ? { status: null, done: [] } : { status: null });

  const settings = nut.data?.settings;
  const target = nut.data?.targets.find((x) => x.date === today);
  const meals = (nut.data?.weekOf === monday ? nut.data.meals : []).filter((m) => m.date === today).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
  const macros = (m: Meal): Macros => (settings ? mealMacros(m, settings.people[0], settings.people, nut.recipes, nut.foods) : ZERO);
  const eaten = meals.filter((m) => m.eaten).map(macros);
  const sum = (k: keyof Macros) => eaten.reduce((n, x) => n + x[k], 0);

  const race = plan?.races.find((r) => r.date >= today);
  const days = race ? daysTo(race.date, today) : 0;
  const g = goals.data;
  const mean = g ? weeklyMeans(g.weights).at(-1) : undefined;
  const milestone = g && nextMilestone(g.goals.weight, today);

  const counted = sessions.filter((s) => s.status !== 'skipped');
  const loading = training.isLoading || nut.isLoading || goals.isLoading;
  const error = training.error ?? nut.error ?? goals.error;

  return (
    <Stack spacing={3}>
      <PageBand large title={formatDate(today, { weekday: 'long', day: 'numeric', month: 'short' })}>
        {race && (
          <Typography sx={{ mt: -0.25 }}>
            {days === 0 ? t('Race day') : t(days === 1 ? '1 day to go' : '{n} days to go', { n: days })} · {race.name}
          </Typography>
        )}
        {plan && week && <WeekStrip monday={week.weekOf} today={today} sessions={week.sessions} />}
      </PageBand>
      {loading && <CircularProgress sx={{ display: 'block', mx: 'auto !important' }} />}
      {error && <Alert severity="error">{error.message}</Alert>}

      {training.data && (
        <Section title={t('Training')} to="/training" note={plan && !sessions.length ? t('Rest day') : counted.length ? t('{done} of {total} done', { done: counted.filter((s) => s.status === 'done').length, total: counted.length }) : undefined}>
          {sessions.map((s, i) => (
            <Box key={s.id} sx={{ borderTop: i ? 1 : 0, borderColor: 'divider', py: 0.75 }}>
              <SessionTile s={s} refPace={plan?.ref10kS} onOpen={() => setOpenId(s.id)} onToggle={() => toggle(s)} />
            </Box>
          ))}
          {plan && sessions.every((s) => s.status !== 'planned') && next && (
            <ButtonBase onClick={() => navigate('/training')} sx={{ width: '100%', justifyContent: 'flex-start', alignItems: 'stretch', textAlign: 'left', gap: 1.5, py: 0.75 }}>
              <Box sx={{ width: 4, my: 0.25, borderRadius: '2px', bgcolor: LOOK[next.type].color, flexShrink: 0 }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" color="text.secondary">
                  {t('Next: {what}', { what: dayLabel(next.date, today) })}
                </Typography>
                <Typography sx={{ fontWeight: 600, lineHeight: 1.3 }}>{tx(next.title)}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {sessionMeta(next, plan.ref10kS)}
                </Typography>
              </Box>
            </ButtonBase>
          )}
          {!plan && <Typography color="text.secondary">{t('Training for a race? Get a plan with daily sessions.')}</Typography>}
        </Section>
      )}

      {nut.data && (
        <Section title={t('Nutrition')} to="/nutrition" note={target && t(DAY_KIND[target.kind])}>
          {target && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2, pt: 0.5, pb: 1.5 }}>
              <Num value={n0(Math.abs(target.kcal - sum('kcal')))} label={target.kcal < sum('kcal') ? t('kcal over') : t('kcal left')} share={sum('kcal') / target.kcal} />
              <Num value={`${n0(sum('protein'))} g`} label={t('of {n} g protein', { n: n0(target.protein) })} share={sum('protein') / target.protein} />
            </Box>
          )}
          {meals.map((m) => (
            <MealRow key={m.id} m={m} macros={macros(m)} foods={nut.foods} recipes={nut.recipes} label={m.slot === 'lunch' && target?.kind === 'run' ? `${t(SLOT[m.slot])}, ${t('after your run')}` : t(SLOT[m.slot])} onOpen={() => setEdit(m)} onToggle={() => void food.saveMeal(monday, { ...m, eaten: !m.eaten }).catch(fail)} />
          ))}
          {!meals.length && (
            <Button size="small" startIcon={<AddIcon />} onClick={() => navigate('/nutrition')} sx={{ ml: -1.5 }}>
              {settings ? t('Plan a meal') : t('Set up')}
            </Button>
          )}
        </Section>
      )}

      {g && (
        <Section title={t('Goals')} to="/goals">
          <Stack spacing={1.25}>
            {(g.goals.weight.length > 0 || g.weights.length > 0) && (
              <>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2, pt: 0.5 }}>
                  {mean && <Num value={`${n1(mean.kg)} kg`} label={t('Weekly average')} />}
                  {milestone && <Num value={`${n1(milestone.kg)} kg`} label={t('Goal by {date}', { date: formatDate(milestone.by, { day: 'numeric', month: 'short' }) })} />}
                </Box>
                <WeighIn weights={g.weights} />
              </>
            )}
            {gifts > 0 && (
              <Button variant="outlined" onClick={() => navigate('/play')} sx={{ alignSelf: 'flex-start' }}>
                {t('Challenges & gifts')} ({gifts})
              </Button>
            )}
            {!g.goals.weight.length && !g.weights.length && !gifts && <Typography color="text.secondary">{race ? `${race.name}, ${formatDate(race.date, { day: 'numeric', month: 'short', year: 'numeric' })}` : t('No goals yet.')}</Typography>}
          </Stack>
        </Section>
      )}

      <MorningSwitch />

      <WorkoutSheet s={sessions.find((s) => s.id === openId) ?? null} days={Array.from({ length: 7 }, (_, i) => addDays(monday, i))} ref10kS={plan?.ref10kS} onClose={() => setOpenId(null)} onChange={change} />
      {edit && settings && nut.data && <MealDialog initial={edit} week={monday} days={Array.from({ length: 7 }, (_, i) => addDays(monday, i))} people={settings.people} foods={nut.data.foods} recipes={nut.data.recipes} map={nut.foods} recipeMap={nut.recipes} onClose={() => setEdit(null)} />}
      <Snackbar open={!!err} autoHideDuration={6000} onClose={() => setErr(null)}>
        <Alert severity="error" variant="filled" onClose={() => setErr(null)}>
          {err}
        </Alert>
      </Snackbar>
    </Stack>
  );
}

function Section({ title, to, note, children }: { title: string; to: string; note?: string; children: ReactNode }) {
  return (
    <Box component="section">
      <ButtonBase onClick={() => navigate(to)} sx={{ display: 'flex', width: '100%', alignItems: 'center', textAlign: 'left', gap: 1, pb: 0.75, mb: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.35rem', lineHeight: 1.2, flexGrow: 1 }}>
          {title}
        </Typography>
        {note && (
          <Typography variant="body2" color="text.secondary">
            {note}
          </Typography>
        )}
        <ChevronRight sx={{ fontSize: 16, color: 'text.secondary' }} />
      </ButtonBase>
      {children}
    </Box>
  );
}

/** A number with its label, and how much of the day's target is reached. */
const Num = ({ value, label, share }: { value: string; label: string; share?: number }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.65rem', lineHeight: 1.15, whiteSpace: 'nowrap' }}>{value}</Typography>
    <Typography variant="body2" color="text.secondary" noWrap>
      {label}
    </Typography>
    {share != null && (
      <Box sx={{ mt: 0.75 }}>
        <AnimatedBar value={share * 100} height={5} />
      </Box>
    )}
  </Box>
);

/** Monday to Sunday with a mark per session, filled once done. Today sits on a small bib. */
function WeekStrip({ monday, today, sessions }: { monday: string; today: string; sessions: TrainingSession[] }) {
  return (
    <ButtonBase onClick={() => navigate('/training')} aria-label={t('This week')} sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, width: '100%', mt: 1.5, borderRadius: '10px' }}>
      {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => {
        const on = d === today;
        const marks = sessions.filter((s) => s.date === d && s.kind !== 'mobility' && s.status !== 'skipped');
        return (
          <Stack key={d} sx={{ alignItems: 'center', gap: '3px', py: 0.75, borderRadius: '10px', bgcolor: on ? C.bib : 'transparent', color: on ? C.bibInk : 'inherit' }}>
            <Typography component="span" sx={{ fontSize: '0.75rem', lineHeight: 1.2 }}>
              {formatDate(d, { weekday: 'short' }).replace('.', '')}
            </Typography>
            <Typography component="span" sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.2rem', lineHeight: 1.1 }}>
              {Number(d.slice(8))}
            </Typography>
            <Stack direction="row" sx={{ gap: '3px', height: 7, alignItems: 'center' }}>
              {marks.map((s) => (
                <Box key={s.id} sx={{ width: 7, height: 7, borderRadius: '50%', border: '1.5px solid currentColor', bgcolor: s.status === 'done' ? 'currentColor' : 'transparent' }} />
              ))}
            </Stack>
          </Stack>
        );
      })}
    </ButtonBase>
  );
}

/** The morning notification with today's plan; turning it on also asks for permission on this device. */
function MorningSwitch() {
  const { data: me } = useMe();
  const m = useMorningPush(me?.morningPush !== false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const test = async () => {
    setTesting(true);
    setResult(null);
    try {
      const r = await m.test();
      setResult(
        r.sent
          ? { ok: true, text: t('Sent. If nothing shows up, check the notification settings and focus mode of your phone.') }
          : { ok: false, text: r.errors.length ? t('Not delivered: {error}', { error: r.errors.join(', ') }) : t('No device is signed up. Turn notifications off and on again in the account menu.') },
      );
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setTesting(false);
    }
  };
  if (m.status === 'unsupported') return null;
  const hint = m.error ?? (m.status === 'needs-install' ? t('Install the app first (Share → Add to Home Screen)') : m.status === 'denied' ? t('Blocked in the browser settings') : t('Sessions and dinner of the day'));
  return (
    <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
      <Stack component="label" direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <Box sx={{ flexGrow: 1 }}>
          <Typography sx={{ fontWeight: 600 }}>{t('Notification in the morning')}</Typography>
          <Typography variant="body2" color={m.error ? 'error' : 'text.secondary'}>
            {hint}
          </Typography>
        </Box>
        <Switch checked={m.on} disabled={m.busy || m.status === 'needs-install' || m.status === 'denied'} onChange={() => void m.toggle()} />
      </Stack>
      {m.status === 'on' && (
        <Button size="small" loading={testing} onClick={() => void test()} sx={{ ml: -1.5, mt: 0.5 }}>
          {t('Send a test notification')}
        </Button>
      )}
      {result && (
        <Alert severity={result.ok ? 'success' : 'error'} sx={{ mt: 1 }}>
          {result.text}
        </Alert>
      )}
    </Box>
  );
}
