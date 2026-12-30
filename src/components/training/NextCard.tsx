import { Box, Button, ButtonBase, Card, Stack, Typography } from '@mui/material';
import { Check as CheckIcon, OutlinedFlag as RouteIcon } from '../../icons';
import { formatDate } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type TrainingSession, addDays } from '../../lib/training';
import { ROUNDED } from '../../theme';
import WorkoutChart from './WorkoutChart';
import { KIND_ICON, LOOK, ZONE, kmText, mainIntensity, paceText, sessionMeta, tx } from './look';

/** "Today", "Tomorrow" or "Monday, 7 Dec". */
export function dayLabel(date: string, today: string): string {
  if (date === today) return t('Today');
  if (date === addDays(today, 1)) return t('Tomorrow');
  return formatDate(date, { weekday: 'long', day: 'numeric', month: 'short' });
}

/** The next training session in full, at the top of the training page. */
export default function NextCard({ s, today, refPace, onOpen, onDone }: { s: TrainingSession; today: string; refPace?: number; onOpen: () => void; onDone?: () => void }) {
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
