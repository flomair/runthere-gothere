import { Box, Button, Card, CardActionArea, CardContent, Chip, Stack, Typography } from '@mui/material';
import { Check as CheckIcon, FitnessCenter as StrengthIcon } from '../icons';
import { formatKm, todayIso } from '../lib/format';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { useTraining } from '../lib/training';
import { LOOK, PHASE, tx } from './TrainingPage';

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
  const phase = data.week?.season?.phase;
  return (
    <Card>
      <CardActionArea onClick={open}>
        <CardContent>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1 }}>
            <StrengthIcon color="primary" />
            <Typography variant="h6" sx={{ flexGrow: 1, lineHeight: 1.2 }}>
              {t('Training today')}
            </Typography>
            {phase && <Chip size="small" label={t(PHASE[phase])} />}
          </Stack>
          {sessions.length === 0 && <Typography color="text.secondary">{t('Rest day. Walk, stretch, sleep well.')}</Typography>}
          <Stack spacing={0.75}>
            {sessions.map((s) => (
              <Stack key={s.id} direction="row" sx={{ alignItems: 'center', gap: 1, opacity: s.status === 'skipped' ? 0.5 : 1 }}>
                <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: LOOK[s.type].color, flexShrink: 0 }} />
                <Typography sx={{ flexGrow: 1, fontWeight: 600 }} noWrap>
                  {tx(s.title)}
                </Typography>
                {s.status === 'done' && <CheckIcon color="success" fontSize="small" />}
                {s.actual && <Typography variant="body2" color="text.secondary">{formatKm(s.actual.km * 1000)}</Typography>}
              </Stack>
            ))}
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}
