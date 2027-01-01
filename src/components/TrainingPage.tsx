import { Alert, Box, ButtonBase, Card, CardContent, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Snackbar, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { Check as CheckIcon, ChevronLeft, ChevronRight, FitnessCenter as StrengthIcon, SettingsOutlined as SettingsIcon, SkipNext as SkipIcon } from '../icons';
import { formatDate, formatPace, todayIso } from '../lib/format';
import { t } from '../lib/i18n';
import { type SeasonWeek, type SessionPatch, type TrainingPlan, type TrainingSession, type TrainingWeek, addDays, mondayOf, useSessionActions, useTraining } from '../lib/training';
import { OFFICIAL_KM, useGoals } from '../lib/goals';
import { C, DISPLAY } from '../theme';
import { Bib, PageBand } from './Bib';
import { shortClock } from './GoalsForm';
import { AnimatedBar } from './motion';
import AheadStrip from './training/AheadStrip';
import ClaudeAccess from './training/ClaudeAccess';
import IntervalsSection from './training/IntervalsSection';
import NextCard from './training/NextCard';
import PlanForm from './training/PlanForm';
import WorkoutSheet from './training/WorkoutSheet';
import { LOOK, PHASE, kmText, sessionMeta, tx } from './training/look';

/** Training: the plan week by week, today first; tap a session for its steps and paces. */
/** #/training?w=<monday>&s=<session id> opens a week and a session (links from the home screen). */
function linkParams() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  return { week: q.get('w') ?? undefined, session: q.get('s') ?? undefined };
}

export default function TrainingPage() {
  const [link] = useState(linkParams);
  const [weekOf, setWeekOf] = useState<string | undefined>(() => (link.week && link.week !== mondayOf(todayIso()) ? link.week : undefined));
  const { data, isLoading, error } = useTraining(weekOf);
  const [editing, setEditing] = useState(false);
  const today = todayIso();

  return (
    <Stack spacing={2}>
      <PageBand
        title={t('Training')}
        right={
          data?.plan && (
            <IconButton onClick={() => setEditing(true)} aria-label={t('Edit plan')} color="inherit" sx={{ mr: -1 }}>
              <SettingsIcon />
            </IconButton>
          )
        }
      >
        {data?.plan && data.week && <PlanHero season={data.season} week={data.week.season} plan={data.plan} />}
      </PageBand>
      {isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />}
      {error && <Alert severity="error">{error.message}</Alert>}
      {data && !data.plan && (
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
            <PlanForm suggestion={data.suggestion} />
            <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 3, pt: 2 }}>
              <ClaudeAccess />
            </Box>
          </CardContent>
        </Card>
      )}
      {data?.plan && data.week && (
        <>
          <WeekPanel key={data.week.weekOf} next={weekOf ? undefined : data.upcoming?.[0]} week={data.week} plan={data.plan} today={today} initialOpen={link.session} onWeek={(w) => setWeekOf(w === mondayOf(today) ? undefined : w)} />
        </>
      )}
      <Dialog open={editing} onClose={() => setEditing(false)} fullWidth maxWidth="sm">
        <DialogTitle>{t('Edit plan')}</DialogTitle>
        <DialogContent>
          {data?.plan && <PlanForm initial={data.plan} onSaved={() => setEditing(false)} />}
          <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 3, pt: 2 }}>
            <IntervalsSection />
          </Box>
          <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 3, pt: 2 }}>
            <ClaudeAccess />
          </Box>
        </DialogContent>
      </Dialog>
    </Stack>
  );
}

/** The next race as a bib (target time, or the days left without one), "Week 3 of 43" and the season as a strip of weeks. */
function PlanHero({ season, week, plan }: { season: SeasonWeek[]; week: SeasonWeek | null; plan: TrainingPlan }) {
  const goals = useGoals();
  const today = todayIso();
  const idx = week ? season.findIndex((w) => w.weekOf === week.weekOf) : -1;
  const race = week?.race ?? plan.races.find((r) => r.date >= (week?.weekOf ?? ''));
  const goal = race && goals.data?.goals.races.find((g) => g.date === race.date);
  const days = race ? Math.max(0, Math.round((Date.parse(race.date) - Date.parse(today)) / 86_400_000)) : 0;
  const daysText = t(days === 1 ? '1 day to go' : '{n} days to go', { n: days });
  return (
    <>
      {race && (
        <Bib
          name={race.name}
          prefix={goal ? t('under') : undefined}
          value={goal ? shortClock(goal.targetS) : String(days)}
          left={formatDate(race.date, { day: 'numeric', month: 'short', year: 'numeric' })}
          right={goal ? `${formatPace(goal.targetS / OFFICIAL_KM[race.distance])}` : daysText}
        />
      )}
      <Stack direction="row" sx={{ gap: 1, alignItems: 'baseline', justifyContent: 'space-between', mt: 2 }}>
        <Typography sx={{ fontWeight: 600 }}>
          {idx >= 0 ? t('Week {n} of {total}', { n: idx + 1, total: season.length }) : t('Outside your plan')}
          {week && ` · ${t(PHASE[week.phase])}`}
          {week?.deload && ` · ${t('Lighter week')}`}
        </Typography>
        {race && goal && days > 0 && <Typography sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{daysText}</Typography>}
      </Stack>
      <Stack direction="row" sx={{ gap: '2px', mt: 1, alignItems: 'flex-end', height: 22 }} aria-hidden>
        {season.map((w, i) => (
          <Box
            key={w.weekOf}
            title={`${formatDate(w.weekOf, { day: 'numeric', month: 'short' })} · ${t(PHASE[w.phase])}`}
            sx={{
              flex: 1,
              borderRadius: '1px',
              height: w.phase === 'race' ? 22 : i === idx ? 20 : 6 + Math.min(10, (w.km / 55) * 10),
              bgcolor: w.phase === 'race' ? C.bandThird : i === idx ? C.bandAccent : C.bandInk,
              opacity: w.phase === 'race' || i <= idx ? 1 : 0.35,
              outline: w.phase === 'race' || i === idx ? `1px solid ${C.bandTrack}` : 'none',
            }}
          />
        ))}
      </Stack>
    </>
  );
}

function WeekPanel({ next, week, plan, today, initialOpen, onWeek }: { next?: TrainingSession; week: TrainingWeek; plan: TrainingPlan; today: string; initialOpen?: string; onWeek: (w: string) => void }) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week.weekOf, i)), [week.weekOf]);
  const [openId, setOpenId] = useState<string | null>(() => (initialOpen && week.sessions.some((s) => s.id === initialOpen) ? initialOpen : null));
  const [err, setErr] = useState<string | null>(null);
  const act = useSessionActions();
  const change = (s: TrainingSession, p: SessionPatch) => void act(s, p).catch((e: Error) => setErr(e.message));
  const counted = week.sessions.filter((s) => s.kind !== 'mobility');
  const done = counted.filter((s) => s.status === 'done').length;
  const open = week.sessions.find((s) => s.id === openId) ?? null;
  // the server's copy may be older than a tick just made
  const nextUp = next && week.sessions.find((s) => s.id === next.id && s.status === 'planned');

  return (
    <>
      {nextUp && <NextCard s={nextUp} today={today} refPace={plan.ref10kS} onOpen={() => setOpenId(nextUp.id)} onDone={nextUp.date <= today ? () => change(nextUp, nextUp.exercises?.length ? { done: nextUp.exercises.map((e) => e.id) } : { status: 'done' }) : undefined} />}
      {days.includes(today) && <AheadStrip today={today} refPace={plan.ref10kS} onChange={change} />}
      <Stack direction="row" sx={{ alignItems: 'center' }}>
        <IconButton onClick={() => onWeek(addDays(week.weekOf, -7))} aria-label={t('Previous week')}>
          <ChevronLeft />
        </IconButton>
        <Box sx={{ flexGrow: 1, textAlign: 'center' }}>
          <Typography sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.4rem' }}>{days.includes(today) ? t('This week') : t('Week of {week}', { week: formatDate(week.weekOf, { day: 'numeric', month: 'short' }) })}</Typography>
          <Typography variant="caption" color="text.secondary">
            {formatDate(days[0], { day: 'numeric', month: 'short' })} – {formatDate(days[6], { day: 'numeric', month: 'short' })}
          </Typography>
        </Box>
        <IconButton onClick={() => onWeek(addDays(week.weekOf, 7))} aria-label={t('Next week')}>
          <ChevronRight />
        </IconButton>
      </Stack>

      <Box>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 0.75 }}>
            <Typography sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '2.2rem', lineHeight: 1.1 }}>{kmText(week.actualKm)}</Typography>
            <Typography color="text.secondary" sx={{ flexGrow: 1 }}>
              {t('of {km} planned', { km: kmText(week.plannedKm) })}
            </Typography>
            <Typography sx={{ fontWeight: 600 }}>{t('{done}/{total} done', { done, total: counted.length })}</Typography>
          </Stack>
          <Box sx={{ mt: 1 }}>
            <AnimatedBar value={week.plannedKm ? (week.actualKm / week.plannedKm) * 100 : 0} />
          </Box>
      </Box>

      {week.note && (
        <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 2, borderLeft: 0 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 600 }}>
            {t('Coach note for this week')}
          </Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
            {week.note}
          </Typography>
        </Box>
      )}

      <Box>
        {days.map((d) => {
          const ses = week.sessions.filter((s) => s.date === d);
          const extra = week.extras.find((e) => e.date === d);
          const isToday = d === today;
          return (
            <Stack key={d} direction="row" sx={{ gap: 1.5, alignItems: 'center', minHeight: 64, py: 0.75, borderTop: 1, borderColor: 'divider' }}>
              <Typography sx={{ width: 58, flexShrink: 0, alignSelf: ses.length > 1 ? 'flex-start' : 'center', pt: ses.length > 1 ? 1.25 : 0, fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
                <Box component="span" sx={isToday ? { bgcolor: C.accent, color: C.onAccent, borderRadius: '3px', px: 0.5, ml: -0.5 } : undefined}>
                  {formatDate(d, { weekday: 'short' }).replace('.', '')} {Number(d.slice(8))}.
                </Box>
              </Typography>
              <Stack spacing={1} sx={{ flexGrow: 1, minWidth: 0 }}>
                {ses.length === 0 && !extra && (
                  <Typography color="text.secondary" sx={{ pl: '16px' }}>
                    {t('Rest day')}
                  </Typography>
                )}
                {ses.map((s) => (
                  <SessionTile key={s.id} s={s} refPace={plan.ref10kS} onOpen={() => setOpenId(s.id)} onToggle={() => change(s, s.status === 'planned' ? (s.exercises?.length ? { done: s.exercises.map((e) => e.id) } : { status: 'done' }) : s.exercises?.length ? { status: null, done: [] } : { status: null })} />
                ))}
                {extra && (
                  <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, px: 1.75, py: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CheckIcon color="success" fontSize="small" />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {t('Extra run: {km}', { km: kmText(extra.km) })}
                    </Typography>
                  </Box>
                )}
              </Stack>
            </Stack>
          );
        })}
      </Box>

      <WorkoutSheet s={open} days={days} ref10kS={plan.ref10kS} onClose={() => setOpenId(null)} onChange={change} />
      <Snackbar open={!!err} autoHideDuration={6000} onClose={() => setErr(null)}>
        <Alert severity="error" onClose={() => setErr(null)} variant="filled">
          {err}
        </Alert>
      </Snackbar>
    </>
  );
}

/** One session in the week list: a colour mark for its type, title, distance and time, a tick to complete it. */
export function SessionTile({ s, refPace, onOpen, onToggle }: { s: TrainingSession; refPace?: number; onOpen: () => void; onToggle?: () => void }) {
  const look = LOOK[s.type];
  const auto = s.status === 'done' && !!s.actual;
  const done = s.status === 'done';
  return (
    <Stack direction="row" sx={{ alignItems: 'center', opacity: s.status === 'skipped' ? 0.6 : 1 }}>
      <ButtonBase onClick={onOpen} sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', alignItems: 'stretch', textAlign: 'left', py: 0.75, gap: 1.5 }}>
        <Box title={t(look.label)} sx={{ width: 4, borderRadius: '2px', my: 0.25, bgcolor: look.color, flexShrink: 0 }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, fontSize: '1rem', lineHeight: 1.3, textDecoration: s.status === 'skipped' ? 'line-through' : 'none', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {tx(s.title)}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {s.actual ? t('{km} run', { km: kmText(s.actual.km) }) : sessionMeta(s, refPace)}
            {s.route ? ` · ${s.route.name}` : ''}
            {s.movedFrom ? ` · ${t('moved')}` : ''}
            {s.feedback ? ` · ${t('Feedback')}` : ''}
          </Typography>
        </Box>
      </ButtonBase>
      {onToggle && (
        <IconButton
          onClick={onToggle}
          disabled={auto}
          aria-label={s.status === 'planned' ? t('Mark done') : t('Undo')}
          sx={{ ml: 1.5, width: 34, height: 34, p: 0, border: '1.5px solid', '&::after': { content: '""', position: 'absolute', inset: -7 }, borderColor: done ? C.accent : C.outline, bgcolor: done ? C.accent : 'transparent', color: done ? C.onAccent : s.status === 'skipped' ? 'text.primary' : 'transparent', '&:hover': { bgcolor: done ? C.accent : 'action.hover' }, '&.Mui-disabled': { color: C.onAccent, bgcolor: C.accent } }}
        >
          {s.status === 'skipped' ? <SkipIcon fontSize="small" /> : <CheckIcon sx={{ fontSize: 16 }} />}
        </IconButton>
      )}
    </Stack>
  );
}
