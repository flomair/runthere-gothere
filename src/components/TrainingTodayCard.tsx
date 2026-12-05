import { Box, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { ChevronRight, FitnessCenter as StrengthIcon } from '../icons';
import { todayIso } from '../lib/format';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { useTraining } from '../lib/training';
import { ROUNDED } from '../theme';
import { SessionTile } from './TrainingPage';
import { PHASE } from './training/look';

/** Home screen: today's training at a glance, or a nudge to set up a plan. */
export default function TrainingTodayCard() {
  const { data } = useTraining();
  if (!data) return null;
  const open = () => navigate('/training');
  if (!data.plan) {
    return (
      <Card variant="outlined">
        <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: '12px !important' }}>
          <StrengthIcon color="primary" />
          <Typography sx={{ flexGrow: 1 }}>{t('Training for a race? Get a plan with daily sessions.')}</Typography>
          <Button size="small" onClick={open}>
            {t('Set up')}
          </Button>
        </CardContent>
      </Card>
    );
  }
  const today = todayIso();
  const sessions = data.week?.sessions.filter((s) => s.date === today) ?? [];
  const idx = data.week?.season ? data.season.findIndex((w) => w.weekOf === data.week!.weekOf) : -1;
  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'baseline', mb: 1, gap: 1 }}>
        <Typography variant="h6" sx={{ fontFamily: ROUNDED, fontWeight: 800, flexGrow: 1 }}>
          {t('Training today')}
        </Typography>
        {idx >= 0 && (
          <Typography variant="body2" color="text.secondary">
            {t('Week {n} of {total}', { n: idx + 1, total: data.season.length })} · {t(PHASE[data.week!.season!.phase])}
          </Typography>
        )}
      </Stack>
      <Stack spacing={1}>
        {sessions.length === 0 && (
          <Card>
            <CardContent sx={{ py: '14px !important' }}>
              <Typography sx={{ fontWeight: 700 }}>{t('Rest day')}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t('Walk, stretch, sleep well.')}
              </Typography>
            </CardContent>
          </Card>
        )}
        {sessions.map((s) => (
          <SessionTile key={s.id} s={s} refPace={data.plan!.ref10kS} onOpen={open} />
        ))}
        <Button size="small" endIcon={<ChevronRight />} onClick={open} sx={{ alignSelf: 'flex-end' }}>
          {t('Whole week')}
        </Button>
      </Stack>
    </Box>
  );
}
