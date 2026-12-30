import { Alert, Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ContentCopy as CopyIcon, DeleteOutlined as DeleteIcon } from '../../icons';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { t } from '../../lib/i18n';

interface Key {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Personal API keys so a coach (e.g. Claude) can read and write the training plan. */
export default function ClaudeAccess() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['tokens'], queryFn: () => api<{ tokens: Key[] }>('/api/tokens') });
  const [label, setLabel] = useState('Claude');
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ token: string }>('/api/tokens', { method: 'POST', json: { label } });
      setFresh(r.token);
      setCopied(false);
      await qc.invalidateQueries({ queryKey: ['tokens'] });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const revoke = async (id: string) => {
    await api(`/api/tokens?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await qc.invalidateQueries({ queryKey: ['tokens'] });
  };

  return (
    <Stack spacing={1.5}>
      <Box>
        <Typography variant="subtitle2">{t('Access for your coach')}</Typography>
        <Typography variant="caption" color="text.secondary">
          {t('A key lets Claude read your plan and write sessions, feedback, notes, meals, recipes, goals and weight readings. It only works for training, nutrition and goals, not for anything else in the app. Revoke it here at any time.')}
        </Typography>
      </Box>
      {fresh && (
        <Alert severity="warning">
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t('Copy the key now. It is shown only once.')}
          </Typography>
          <Box sx={{ fontFamily: 'monospace', fontSize: '0.8rem', wordBreak: 'break-all', bgcolor: 'background.paper', p: 1, borderRadius: 1 }}>{fresh}</Box>
          <Button
            size="small"
            startIcon={<CopyIcon />}
            sx={{ mt: 1 }}
            onClick={() => {
              void navigator.clipboard?.writeText(fresh).then(() => setCopied(true));
            }}
          >
            {copied ? t('Copied') : t('Copy')}
          </Button>
        </Alert>
      )}
      {data?.tokens.map((k) => (
        <Stack key={k.id} direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600 }} noWrap>
              {k.label} <Typography component="span" variant="caption" color="text.secondary">{k.prefix}…</Typography>
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {k.lastUsedAt ? t('Last used {date}', { date: formatDate(k.lastUsedAt, { dateStyle: 'medium', timeStyle: 'short' }) }) : t('Not used yet')}
            </Typography>
          </Box>
          <IconButton onClick={() => void revoke(k.id)} aria-label={t('Revoke')}>
            <DeleteIcon />
          </IconButton>
        </Stack>
      ))}
      <Stack direction="row" sx={{ gap: 1 }}>
        <TextField size="small" label={t('Name')} value={label} onChange={(e) => setLabel(e.target.value)} sx={{ flexGrow: 1 }} />
        <Button variant="outlined" onClick={create} loading={busy}>
          {t('Create key')}
        </Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );
}
