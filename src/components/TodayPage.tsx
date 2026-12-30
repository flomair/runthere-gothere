import { Alert, Box, Button, ButtonBase, CircularProgress, Snackbar, Stack, Switch, Typography } from '@mui/material';
import { type ReactNode, useState } from 'react';
import { ChevronRight } from '../icons';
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
import { usePlayCount } from './PlayStrip';
import { SessionTile } from './TrainingPage';
import WeighIn from './WeighIn';
import MealDialog from './nutrition/MealDialog';
import MealRow from './nutrition/MealRow';
import { DAY_KIND, SLOT, n0, n1 } from './nutrition/look';
import { dayLabel } from './training/NextCard';
import WorkoutSheet from './training/WorkoutSheet';
import { tx } from './training/look';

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
  const total = counted.length + meals.length;
  const done = counted.filter((s) => s.status === 'done').length + eaten.length;
  const loading = training.isLoading || nut.isLoading || goals.isLoading;
  const error = training.error ?? nut.error ?? goals.error;

  return (
    <Stack spacing={3}>
      <PageBand title={t('Today')} right={race && <Typography sx={{ fontWeight: 600 }}>{days === 0 ? t('Race day') : t(days === 1 ? '1 day to go' : '{n} days to go', { n: days })}</Typography>}>
        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 'clamp(2.6rem, 13.5vw, 4rem)', lineHeight: 1 }}>{formatDate(today, { weekday: 'long', day: 'numeric', month: 'short' })}</Typography>
        {total > 0 && (
          <Box sx={{ mt: 1.5 }}>
            <Stack direction="row" sx={{ gap: '4px' }} aria-hidden>
              {Array.from({ length: total }, (_, i) => (
                <Box key={i} sx={{ flex: 1, height: 14, border: `2px solid ${C.bandTrack}`, bgcolor: i < done ? C.bandAccent : C.bandTrack }} />
              ))}
            </Stack>
            <Typography sx={{ mt: 0.5, fontWeight: 600, fontSize: '0.9rem' }}>{done === total ? t('Everything done for today') : t('{done} of {total} done', { done, total })}</Typography>
          </Box>
        )}
      </PageBand>
      {loading && <CircularProgress sx={{ display: 'block', mx: 'auto !important' }} />}
      {error && <Alert severity="error">{error.message}</Alert>}

      {training.data && (
        <Section title={t('Training')} to="/training">
          {sessions.map((s, i) => (
            <Box key={s.id} sx={{ borderTop: i ? 1 : 0, borderColor: 'divider', py: 0.75 }}>
              <SessionTile s={s} refPace={plan?.ref10kS} onOpen={() => setOpenId(s.id)} onToggle={() => toggle(s)} />
            </Box>
          ))}
          {plan && !sessions.length && <Typography sx={{ fontWeight: 700 }}>{t('Rest day')}</Typography>}
          {plan && sessions.every((s) => s.status !== 'planned') && next && (
            <Typography variant="body2" color="text.secondary" sx={{ pt: sessions.length ? 1 : 0 }}>
              {t('Next: {what}', { what: `${tx(next.title)}, ${dayLabel(next.date, today)}` })}
            </Typography>
          )}
          {!plan && <Typography color="text.secondary">{t('Training for a race? Get a plan with daily sessions.')}</Typography>}
        </Section>
      )}

      {nut.data && (
        <Section title={t('Nutrition')} to="/nutrition" note={target && t(DAY_KIND[target.kind])}>
          {target && (
            <Stack direction="row" sx={{ gap: 3, alignItems: 'baseline', pb: 1 }}>
              <Num value={n0(Math.abs(target.kcal - sum('kcal')))} label={target.kcal < sum('kcal') ? t('kcal over') : t('kcal left')} />
              <Num value={`${n0(sum('protein'))} / ${n0(target.protein)} g`} label={t('Protein')} />
            </Stack>
          )}
          {meals.map((m) => (
            <MealRow key={m.id} m={m} macros={macros(m)} foods={nut.foods} recipes={nut.recipes} label={t(SLOT[m.slot])} onOpen={() => setEdit(m)} onToggle={() => void food.saveMeal(monday, { ...m, eaten: !m.eaten }).catch(fail)} />
          ))}
          {!meals.length && (
            <Button variant="outlined" onClick={() => navigate('/nutrition')} sx={{ alignSelf: 'flex-start' }}>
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
                <Stack direction="row" sx={{ gap: 3, alignItems: 'baseline' }}>
                  {mean && <Num value={`${n1(mean.kg)} kg`} label={t('Weekly average')} />}
                  {milestone && <Num value={`${n1(milestone.kg)} kg`} label={t('Goal by {date}', { date: formatDate(milestone.by, { day: 'numeric', month: 'short' }) })} />}
                </Stack>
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
      <ButtonBase onClick={() => navigate(to)} sx={{ display: 'flex', width: '100%', alignItems: 'center', textAlign: 'left', gap: 1, pb: 0.75, mb: 1, borderBottom: `3px solid ${C.ink}` }}>
        <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '1.7rem', lineHeight: 1.1, flexGrow: 1 }}>
          {title}
        </Typography>
        {note && <Typography sx={{ fontWeight: 600 }}>{note}</Typography>}
        <ChevronRight fontSize="small" />
      </ButtonBase>
      {children}
    </Box>
  );
}

const Num = ({ value, label }: { value: string; label: string }) => (
  <Box>
    <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '1.9rem', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{value}</Typography>
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
  </Box>
);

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
          <Typography sx={{ fontWeight: 700 }}>{t('Notification in the morning')}</Typography>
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
