import { Box, Button, ButtonBase, Stack, Typography } from '@mui/material';
import { Check as CheckIcon, OutlinedFlag as RouteIcon } from '../../icons';
import { formatDate } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type TrainingSession, addDays } from '../../lib/training';
import { C, DISPLAY } from '../../theme';
import WorkoutChart from './WorkoutChart';
import { LOOK, ZONE, kmText, mainIntensity, paceText, sessionMeta, tx } from './look';

/** "Today", "Tomorrow" or "Monday, 7 Dec". */
export function dayLabel(date: string, today: string): string {
  if (date === today) return t('Today');
  if (date === addDays(today, 1)) return t('Tomorrow');
  return formatDate(date, { weekday: 'long', day: 'numeric', month: 'short' });
}

/** The next training session in full, at the top of the training page. */
export default function NextCard({ s, today, refPace, onOpen, onDone }: { s: TrainingSession; today: string; refPace?: number; onOpen: () => void; onDone?: () => void }) {
  const look = LOOK[s.type];
  const main = mainIntensity(s);
  const pace = main ? paceText(main, refPace) : null;
  const [, time] = sessionMeta(s, refPace).split(' · ');
  return (
    <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
      <ButtonBase onClick={onOpen} sx={{ display: 'block', width: '100%', textAlign: 'left' }}>
        <Box sx={{ pt: 0.5 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            <Box component="span" sx={{ bgcolor: C.accent, color: C.onAccent, borderRadius: '6px', px: 1, py: 0.25, fontWeight: 600, fontSize: '0.82rem' }}>
              {dayLabel(s.date, today)}
            </Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {t(look.label)}
            </Typography>
          </Stack>
          <Typography sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: '2rem', lineHeight: 1.1, mt: 0.75 }}>{tx(s.title)}</Typography>
        </Box>
        <Box sx={{ pt: 1.5, pb: 1 }}>
          <Stack direction="row" sx={{ gap: 1 }}>
            {s.km ? <Big label={t('Distance')} value={kmText(s.km)} /> : null}
            <Big label={t('Time')} value={time ?? (s.minutes ? t('{n} min', { n: s.minutes }) : '–')} />
            {main ? <Big label={pace ? t('Target pace') : t('Effort')} value={pace ? pace.replace(/ \/.*/, '') : t(ZONE[main].label)} /> : s.exercises ? <Big label={t('Exercises')} value={String(s.exercises.length)} /> : null}
          </Stack>
          {/* a steady run is one block: nothing to see in a chart */}
          {s.blocks && (s.blocks.length > 1 || (s.blocks[0]?.reps ?? 1) > 1) && (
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
      <Stack direction="row" sx={{ gap: 1, pb: 2.5, pt: 1 }}>
        <Button variant={onDone ? 'outlined' : 'contained'} onClick={onOpen} sx={{ flex: 1 }}>
          {t('Details & steps')}
        </Button>
        {onDone && (
          <Button variant="contained" startIcon={<CheckIcon />} onClick={onDone} sx={{ flex: 1 }}>
            {t('Mark done')}
          </Button>
        )}
      </Stack>
    </Box>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography sx={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 'clamp(1.25rem, 5.6vw, 1.5rem)', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
        {value}
      </Typography>
    </Box>
  );
}
