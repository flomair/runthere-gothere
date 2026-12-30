import { Alert, Box, ButtonBase, Card, CardContent, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Snackbar, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { Check as CheckIcon, ChevronLeft, ChevronRight, FitnessCenter as StrengthIcon, SettingsOutlined as SettingsIcon, SkipNext as SkipIcon } from '../icons';
import { formatDate, todayIso } from '../lib/format';
import { t } from '../lib/i18n';
import { type SeasonWeek, type SessionPatch, type TrainingPlan, type TrainingSession, type TrainingWeek, addDays, mondayOf, useSessionActions, useTraining } from '../lib/training';
import { ROUNDED, WIDGET_GRADIENT } from '../theme';
import { AnimatedBar } from './motion';
import ClaudeAccess from './training/ClaudeAccess';
import IntervalsSection from './training/IntervalsSection';
import NextCard from './training/NextCard';
import PlanForm from './training/PlanForm';
import WorkoutSheet from './training/WorkoutSheet';
import { KIND_ICON, LOOK, PHASE, kmText, sessionMeta, tx } from './training/look';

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
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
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
          <PlanHero season={data.season} week={data.week.season} plan={data.plan} />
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

/** Race, "Week 3 of 43", the season as a strip of weeks. */
function PlanHero({ season, week, plan }: { season: SeasonWeek[]; week: SeasonWeek | null; plan: TrainingPlan }) {
  const idx = week ? season.findIndex((w) => w.weekOf === week.weekOf) : -1;
  const race = week?.race ?? plan.races.find((r) => r.date >= (week?.weekOf ?? ''));
  return (
    <Box sx={{ background: WIDGET_GRADIENT, color: '#fff', borderRadius: '24px', p: 2.5, boxShadow: '0 12px 32px -16px rgba(63,124,246,.7)' }}>
      {race && (
        <Typography variant="body2" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, opacity: 0.85 }}>
          {race.name} · {formatDate(race.date, { day: 'numeric', month: 'short', year: 'numeric' })}
        </Typography>
      )}
      <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800, fontSize: '2rem', lineHeight: 1.15, mt: 0.5 }}>
        {idx >= 0 ? t('Week {n} of {total}', { n: idx + 1, total: season.length }) : t('Outside your plan')}
      </Typography>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', mt: 1, flexWrap: 'wrap' }}>
        {week && <Box sx={{ bgcolor: 'rgba(255,255,255,.22)', borderRadius: 99, px: 1.25, py: 0.25, fontWeight: 700, fontSize: '0.85rem' }}>{t(PHASE[week.phase])}</Box>}
        {week?.deload && <Box sx={{ border: '1px solid rgba(255,255,255,.6)', borderRadius: 99, px: 1.25, py: 0.25, fontWeight: 700, fontSize: '0.85rem' }}>{t('Lighter week')}</Box>}
        {week?.weeksToRace !== undefined && week.weeksToRace > 0 && race && (
          <Typography variant="body2" sx={{ opacity: 0.9 }}>
            {t(week.weeksToRace === 1 ? '1 week to {race}' : '{n} weeks to {race}', { n: week.weeksToRace, race: race.name })}
          </Typography>
        )}
      </Stack>
      <Stack direction="row" sx={{ gap: '2px', mt: 2, alignItems: 'flex-end', height: 22 }} aria-hidden>
        {season.map((w, i) => (
          <Box
            key={w.weekOf}
            title={`${formatDate(w.weekOf, { day: 'numeric', month: 'short' })} · ${t(PHASE[w.phase])}`}
            sx={{
              flex: 1,
              height: w.phase === 'race' ? 22 : i === idx ? 18 : 6 + Math.min(10, (w.km / 55) * 10),
              borderRadius: 2,
              bgcolor: w.phase === 'race' ? '#FFD166' : i === idx ? '#fff' : i < idx ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.32)',
            }}
          />
        ))}
      </Stack>
    </Box>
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
      <Stack direction="row" sx={{ alignItems: 'center' }}>
        <IconButton onClick={() => onWeek(addDays(week.weekOf, -7))} aria-label={t('Previous week')}>
          <ChevronLeft />
        </IconButton>
        <Box sx={{ flexGrow: 1, textAlign: 'center' }}>
          <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800, fontSize: '1.15rem' }}>{days.includes(today) ? t('This week') : t('Week of {week}', { week: formatDate(week.weekOf, { day: 'numeric', month: 'short' }) })}</Typography>
          <Typography variant="caption" color="text.secondary">
            {formatDate(days[0], { day: 'numeric', month: 'short' })} – {formatDate(days[6], { day: 'numeric', month: 'short' })}
          </Typography>
        </Box>
        <IconButton onClick={() => onWeek(addDays(week.weekOf, 7))} aria-label={t('Next week')}>
          <ChevronRight />
        </IconButton>
      </Stack>

      <Card>
        <CardContent sx={{ py: '14px !important' }}>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 0.75 }}>
            <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800, fontSize: '1.6rem' }}>{kmText(week.actualKm)}</Typography>
            <Typography color="text.secondary" sx={{ flexGrow: 1 }}>
              {t('of {km} planned', { km: kmText(week.plannedKm) })}
            </Typography>
            <Typography sx={{ fontWeight: 700 }}>{t('{done}/{total} done', { done, total: counted.length })}</Typography>
          </Stack>
          <AnimatedBar value={week.plannedKm ? Math.min(1, week.actualKm / week.plannedKm) : 0} />
        </CardContent>
      </Card>

      {week.note && (
        <Box sx={{ bgcolor: 'action.hover', borderRadius: 3, p: 2, borderLeft: 0 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
            {t('Coach note for this week')}
          </Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
            {week.note}
          </Typography>
        </Box>
      )}

      <Stack spacing={1.25}>
        {days.map((d) => {
          const ses = week.sessions.filter((s) => s.date === d);
          const extra = week.extras.find((e) => e.date === d);
          const isToday = d === today;
          return (
            <Stack key={d} direction="row" sx={{ gap: 1.5, alignItems: 'flex-start' }}>
              <Box sx={{ width: 44, flexShrink: 0, textAlign: 'center', pt: 0.75 }}>
                <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, textTransform: 'uppercase', color: isToday ? 'primary.main' : 'text.secondary', lineHeight: 1.2 }}>
                  {formatDate(d, { weekday: 'short' })}
                </Typography>
                <Box sx={{ mx: 'auto', mt: 0.25, width: 34, height: 34, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: isToday ? 'primary.main' : 'transparent', color: isToday ? 'primary.contrastText' : 'text.primary' }}>
                  <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800, fontSize: '1.1rem' }}>{Number(d.slice(8))}</Typography>
                </Box>
              </Box>
              <Stack spacing={1} sx={{ flexGrow: 1, minWidth: 0 }}>
                {ses.length === 0 && !extra && (
                  <Box sx={{ border: 1, borderStyle: 'dashed', borderColor: 'divider', borderRadius: 3, px: 1.75, py: 1.5 }}>
                    <Typography color="text.secondary" sx={{ fontWeight: 600 }}>
                      {t('Rest day')}
                    </Typography>
                  </Box>
                )}
                {ses.map((s) => (
                  <SessionTile key={s.id} s={s} refPace={plan.ref10kS} onOpen={() => setOpenId(s.id)} onToggle={() => change(s, s.status === 'planned' ? (s.exercises?.length ? { done: s.exercises.map((e) => e.id) } : { status: 'done' }) : s.exercises?.length ? { status: null, done: [] } : { status: null })} />
                ))}
                {extra && (
                  <Box sx={{ bgcolor: 'action.hover', borderRadius: 3, px: 1.75, py: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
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
      </Stack>

      <WorkoutSheet s={open} days={days} ref10kS={plan.ref10kS} onClose={() => setOpenId(null)} onChange={change} />
      <Snackbar open={!!err} autoHideDuration={6000} onClose={() => setErr(null)}>
        <Alert severity="error" onClose={() => setErr(null)} variant="filled">
          {err}
        </Alert>
      </Snackbar>
    </>
  );
}

/** One session in the week list: colour tile, title, distance and time, a tick to complete it. */
export function SessionTile({ s, refPace, onOpen, onToggle }: { s: TrainingSession; refPace?: number; onOpen: () => void; onToggle?: () => void }) {
  const look = LOOK[s.type];
  const Icon = KIND_ICON[s.kind];
  const auto = s.status === 'done' && !!s.actual;
  return (
    <Card sx={{ opacity: s.status === 'skipped' ? 0.55 : 1, borderRadius: '16px' }}>
      <Stack direction="row" sx={{ alignItems: 'center' }}>
        <ButtonBase onClick={onOpen} sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', textAlign: 'left', p: 1.25, gap: 1.5 }}>
          <Box sx={{ width: 44, height: 44, borderRadius: '12px', bgcolor: look.color, color: '#fff', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Icon />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, lineHeight: 1.25, textDecoration: s.status === 'skipped' ? 'line-through' : 'none', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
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
            sx={{ mr: 1, width: 40, height: 40, border: 2, borderColor: s.status === 'done' ? 'success.main' : 'divider', bgcolor: s.status === 'done' ? 'success.main' : 'transparent', color: s.status === 'done' ? '#fff' : 'text.disabled', '&.Mui-disabled': { color: '#fff' } }}
          >
            {s.status === 'skipped' ? <SkipIcon fontSize="small" /> : <CheckIcon fontSize="small" />}
          </IconButton>
        )}
      </Stack>
    </Card>
  );
}
