import { Box, Button, ButtonBase, Card, CardContent, Stack, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { Check as CheckIcon, ChevronRight, FitnessCenter as StrengthIcon, OutlinedFlag as RouteIcon } from '../icons';
import { formatDate, todayIso } from '../lib/format';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { type TrainingSession, addDays, useSessionActions, useTraining } from '../lib/training';
import { ROUNDED } from '../theme';
import { AnimatedBar } from './motion';
import WorkoutChart from './training/WorkoutChart';
import { KIND_ICON, LOOK, PHASE, ZONE, kmText, mainIntensity, paceText, sessionMeta, tx } from './training/look';

/** "Today", "Tomorrow" or "Monday, 7 Dec". */
export function dayLabel(date: string, today: string): string {
  if (date === today) return t('Today');
  if (date === addDays(today, 1)) return t('Tomorrow');
  return formatDate(date, { weekday: 'long', day: 'numeric', month: 'short' });
}

const openSession = (s: TrainingSession) => navigate(`/training?w=${s.weekOf}&s=${encodeURIComponent(s.id)}`);

/** Home screen, first thing: the next training session in full, then the ones after it. */
export default function TrainingTodayCard() {
  const { data } = useTraining();
  const qc = useQueryClient();
  const act = useSessionActions();
  if (!data) return null;
  if (!data.plan) {
    return (
      <Card variant="outlined">
        <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: '12px !important' }}>
          <StrengthIcon color="primary" />
          <Typography sx={{ flexGrow: 1 }}>{t('Training for a race? Get a plan with daily sessions.')}</Typography>
          <Button size="small" onClick={() => navigate('/training')}>
            {t('Set up')}
          </Button>
        </CardContent>
      </Card>
    );
  }
  const today = todayIso();
  const [next, ...later] = data.upcoming ?? [];
  const week = data.week;
  const idx = week?.season ? data.season.findIndex((w) => w.weekOf === week.weekOf) : -1;
  const ref = data.plan.ref10kS;
  const done = (s: TrainingSession) => void act(s, s.exercises?.length ? { done: s.exercises.map((e) => e.id) } : { status: 'done' }).then(() => qc.invalidateQueries({ queryKey: ['training'] }));

  return (
    <Box component="section">
      <Stack direction="row" sx={{ alignItems: 'baseline', mb: 1.25, gap: 1 }}>
        <Typography variant="h5" component="h2" sx={{ fontFamily: ROUNDED, fontWeight: 800, flexGrow: 1 }}>
          {t('Your training')}
        </Typography>
        <Button size="small" endIcon={<ChevronRight />} onClick={() => navigate('/training')}>
          {t('Plan')}
        </Button>
      </Stack>

      {next ? <NextCard s={next} today={today} refPace={ref} onOpen={() => openSession(next)} onDone={next.date <= today ? () => done(next) : undefined} /> : (
        <Card>
          <CardContent>
            <Typography sx={{ fontWeight: 700 }}>{t('Nothing open in the next two weeks.')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t('Walk, stretch, sleep well.')}
            </Typography>
          </CardContent>
        </Card>
      )}

      {later.length > 0 && (
        <Card sx={{ mt: 1.5 }}>
          <CardContent sx={{ py: '8px !important' }}>
            <Typography variant="overline" color="text.secondary">
              {t('After that')}
            </Typography>
            {later.map((s) => {
              const Icon = KIND_ICON[s.kind];
              return (
                <ButtonBase key={s.id} onClick={() => openSession(s)} sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, py: 1, borderTop: 1, borderColor: 'divider' }}>
                  <Box sx={{ width: 32, height: 32, borderRadius: '9px', bgcolor: LOOK[s.type].color, color: '#fff', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                    <Icon fontSize="small" />
                  </Box>
                  <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                    <Typography sx={{ fontWeight: 700, lineHeight: 1.25 }} noWrap>
                      {tx(s.title)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {dayLabel(s.date, today)} · {sessionMeta(s, ref)}
                    </Typography>
                  </Box>
                  <ChevronRight fontSize="small" color="action" />
                </ButtonBase>
              );
            })}
          </CardContent>
        </Card>
      )}

      {week?.season && (
        <Box sx={{ mt: 1.5, px: 0.5 }}>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, mb: 0.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, flexGrow: 1 }}>
              {idx >= 0 ? t('Week {n} of {total}', { n: idx + 1, total: data.season.length }) : ''} · {t(PHASE[week.season.phase])}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('{km} of {planned}', { km: kmText(week.actualKm), planned: kmText(week.plannedKm) })}
            </Typography>
          </Stack>
          <AnimatedBar value={week.plannedKm ? Math.min(1, week.actualKm / week.plannedKm) : 0} />
        </Box>
      )}
    </Box>
  );
}

function NextCard({ s, today, refPace, onOpen, onDone }: { s: TrainingSession; today: string; refPace?: number; onOpen: () => void; onDone?: () => void }) {
  const look = LOOK[s.type];
  const Icon = KIND_ICON[s.kind];
  const main = mainIntensity(s);
  const pace = main ? paceText(main, refPace) : null;
  const [, time] = sessionMeta(s, refPace).split(' · ');
  return (
    <Card sx={{ borderRadius: '24px', overflow: 'hidden' }}>
      <ButtonBase onClick={onOpen} sx={{ display: 'block', width: '100%', textAlign: 'left' }}>
        <Box sx={{ bgcolor: look.color, color: '#fff', px: 2.5, pt: 2, pb: 2.25 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, opacity: 0.92 }}>
            <Icon fontSize="small" />
            <Typography variant="body2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.7 }}>
              {dayLabel(s.date, today)} · {t(look.label)}
            </Typography>
          </Stack>
          <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800, fontSize: '1.75rem', lineHeight: 1.15, mt: 0.75 }}>{tx(s.title)}</Typography>
        </Box>
        <Box sx={{ px: 2.5, pt: 2, pb: 1 }}>
          <Stack direction="row" sx={{ gap: 1 }}>
            {s.km ? <Big label={t('Distance')} value={kmText(s.km)} /> : null}
            <Big label={t('Time')} value={time ?? (s.minutes ? t('{n} min', { n: s.minutes }) : '–')} />
            {main ? <Big label={pace ? t('Target pace') : t('Effort')} value={pace ? pace.replace(/ \/.*/, '') : t(ZONE[main].label)} /> : s.exercises ? <Big label={t('Exercises')} value={String(s.exercises.length)} /> : null}
          </Stack>
          {s.blocks && (
            <Box sx={{ mt: 1.5 }}>
              <WorkoutChart blocks={s.blocks} ref10kS={refPace} height={56} />
            </Box>
          )}
          {s.route && (
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mt: 1.5, color: 'text.secondary' }}>
              <RouteIcon fontSize="small" />
              <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                {s.route.name} · {kmText(s.route.km)}
              </Typography>
            </Stack>
          )}
          {s.feedback && (
            <Typography variant="body2" color="primary" sx={{ mt: 1, fontWeight: 600 }}>
              {t('Feedback from your coach')}
            </Typography>
          )}
        </Box>
      </ButtonBase>
      <Stack direction="row" sx={{ gap: 1, px: 2.5, pb: 2, pt: 1 }}>
        <Button variant={onDone ? 'outlined' : 'contained'} onClick={onOpen} sx={{ flex: 1 }}>
          {t('Details & steps')}
        </Button>
        {onDone && (
          <Button variant="contained" startIcon={<CheckIcon />} onClick={onDone} sx={{ flex: 1 }}>
            {t('Mark done')}
          </Button>
        )}
      </Stack>
    </Card>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700 }}>
        {label}
      </Typography>
      <Typography sx={{ fontFamily: ROUNDED, fontWeight: 800, fontSize: { xs: '1.1rem', sm: '1.3rem' }, lineHeight: 1.2, whiteSpace: 'nowrap' }}>
        {value}
      </Typography>
    </Box>
  );
}
