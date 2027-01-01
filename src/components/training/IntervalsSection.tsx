import { Alert, Box, Button, Link, Stack, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { t } from '../../lib/i18n';

interface Conn {
  athleteId: string;
  name?: string;
  connectedAt: string;
  lastSyncAt?: string;
  lastCount?: number;
  lastError?: string | null;
}

/** Intervals.icu: the planned runs of the next two weeks go there, and from there to the watch (e.g. Watchletic). */
export default function IntervalsSection() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['intervals'], queryFn: () => api<{ intervals: Conn | null }>('/api/intervals') });
  const [key, setKey] = useState('');
  const [athlete, setAthlete] = useState('0');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const conn = data?.intervals;
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
      await qc.invalidateQueries({ queryKey: ['intervals'] });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack spacing={1.5}>
      <Box>
        <Typography variant="subtitle2">{t('Watch: Intervals.icu')}</Typography>
        <Typography variant="caption" color="text.secondary">
          {t('Your runs of the next two weeks go to Intervals.icu (fast parts by pace, easy parts by heart rate), after every change and once a day. Watchletic and other watch apps pick them up from there.')}
        </Typography>
      </Box>
      {conn ? (
        <>
          <Typography variant="body2">
            {t('Connected{name}.', { name: conn.name ? ` (${conn.name})` : '' })}{' '}
            {conn.lastSyncAt ? t('Last sent {date}: {n} runs.', { date: formatDate(conn.lastSyncAt, { dateStyle: 'medium', timeStyle: 'short' }), n: conn.lastCount ?? 0 }) : ''}
          </Typography>
          {conn.lastError && <Alert severity="warning">{t('Last attempt failed: {error}', { error: conn.lastError })}</Alert>}
          <Stack direction="row" sx={{ gap: 1 }}>
            <Button variant="outlined" loading={busy} onClick={() => void run(() => api('/api/intervals/sync', { method: 'POST' }), t('Sent to Intervals.icu.'))}>
              {t('Send now')}
            </Button>
            <Button color="inherit" disabled={busy} onClick={() => void run(() => api('/api/intervals', { method: 'DELETE' }), t('Disconnected.'))}>
              {t('Disconnect')}
            </Button>
          </Stack>
        </>
      ) : (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1 }}>
            <TextField size="small" type="password" label={t('API key')} value={key} onChange={(e) => setKey(e.target.value)} sx={{ flexGrow: 1 }} autoComplete="off" />
            <TextField size="small" label={t('Athlete id')} value={athlete} onChange={(e) => setAthlete(e.target.value)} sx={{ width: { sm: 120 } }} />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {t('Find the key in Intervals.icu under Settings → Developer Settings. Athlete id 0 means your own account.')}{' '}
            <Link href="https://intervals.icu/settings" target="_blank" rel="noopener">
              intervals.icu/settings
            </Link>
          </Typography>
          <Button variant="outlined" loading={busy} disabled={!key.trim()} onClick={() => void run(() => api('/api/intervals', { method: 'PUT', json: { key, athleteId: athlete } }).then(() => setKey('')), t('Connected and sent.'))} sx={{ alignSelf: 'flex-start' }}>
            {t('Connect')}
          </Button>
        </>
      )}
      {msg && <Alert severity={msg.ok ? 'success' : 'error'}>{msg.text}</Alert>}
    </Stack>
  );
}
