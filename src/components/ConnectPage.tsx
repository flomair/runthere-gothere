import { Alert, Box, Button, Card, CardContent, CircularProgress, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Check as CheckIcon, FitnessCenter as StrengthIcon } from '../icons';
import { api } from '../lib/api';
import { t } from '../lib/i18n';
import { navigate } from '../lib/nav';
import { ROUNDED } from '../theme';

/** Consent for the Claude connector (OAuth): #/connect?req=… */
export default function ConnectPage() {
  const req = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('req') ?? '';
  const { data, error, isLoading } = useQuery({ queryKey: ['connect', req], queryFn: () => api<{ client: string; redirectHost: string }>(`/api/oauth/approve?req=${encodeURIComponent(req)}`), enabled: !!req, retry: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const answer = async (allow: boolean) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ redirect: string }>('/api/oauth/approve', { method: 'POST', json: { req, allow } });
      window.location.href = r.redirect;
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  return (
    <Stack sx={{ alignItems: 'center', pt: { xs: 2, sm: 6 } }}>
      <Card sx={{ maxWidth: 480, width: '100%', borderRadius: '24px' }}>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center', mb: 2 }}>
            <Box sx={{ width: 48, height: 48, borderRadius: '14px', bgcolor: 'primary.main', color: 'primary.contrastText', display: 'grid', placeItems: 'center' }}>
              <StrengthIcon />
            </Box>
            <Typography variant="h5" component="h1" sx={{ fontFamily: ROUNDED, fontWeight: 800, lineHeight: 1.2 }}>
              {t('Connect {client}', { client: data?.client ?? 'Claude' })}
            </Typography>
          </Stack>
          {!req && <Alert severity="error">{t('This link is incomplete. Start connecting again in Claude.')}</Alert>}
          {isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto', my: 3 }} />}
          {error && <Alert severity="error">{error.message}</Alert>}
          {data && (
            <>
              <Typography sx={{ mb: 1.5 }}>{t('{client} asks for access to your training, nutrition and goals in this app. It will be able to:', { client: data.client })}</Typography>
              <Stack spacing={0.75} sx={{ mb: 2 }}>
                {[t('read your plan, weeks and Strava runs'), t('change, add and remove sessions'), t('write feedback and week notes'), t('read your saved Strava routes'), t('read and change your meals, recipes, foods and nutrition targets'), t('read and change your goals and weight readings')].map((x) => (
                  <Stack key={x} direction="row" sx={{ gap: 1, alignItems: 'flex-start' }}>
                    <CheckIcon color="success" fontSize="small" sx={{ mt: 0.3 }} />
                    <Typography variant="body2">{x}</Typography>
                  </Stack>
                ))}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                {t('Nothing outside training, nutrition and goals: no journeys, friends or settings. You can revoke the access any time under Training → settings → Access for your coach.')}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                {t('You will be sent back to {host}.', { host: data.redirectHost })}
              </Typography>
              {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
              <Stack direction="row" sx={{ gap: 1 }}>
                <Button variant="outlined" fullWidth disabled={busy} onClick={() => void answer(false)}>
                  {t('Deny')}
                </Button>
                <Button variant="contained" fullWidth loading={busy} onClick={() => void answer(true)}>
                  {t('Allow')}
                </Button>
              </Stack>
            </>
          )}
          {!data && !isLoading && (
            <Button sx={{ mt: 2 }} onClick={() => navigate('/')}>
              {t('Back to the app')}
            </Button>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
