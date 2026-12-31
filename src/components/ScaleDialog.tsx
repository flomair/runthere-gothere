import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, IconButton, Stack, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Close as CloseIcon, ContentCopy as CopyIcon } from '../icons';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { t } from '../lib/i18n';

interface Key {
  scope: string;
  lastUsedAt: string | null;
}

/** Key, address and steps for the iPhone Shortcut that sends the latest weight from Apple Health. */
export default function ScaleDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['tokens'], queryFn: () => api<{ tokens: Key[] }>('/api/tokens'), enabled: open });
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = data?.tokens.find((k) => k.scope === 'weight');
  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      setFresh((await api<{ token: string }>('/api/tokens', { method: 'POST', json: { label: t('Scale'), scope: 'weight' } })).token);
      await qc.invalidateQueries({ queryKey: ['tokens'] });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    setFresh(null);
    onClose();
  };
  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', pr: 1.5 }}>
        <Box component="span" sx={{ flexGrow: 1 }}>
          {t('Connect scale')}
        </Box>
        <IconButton onClick={close} aria-label={t('Close')}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2">{t('If your scale saves to Apple Health, a Shortcut on your iPhone can send the weight here. The key for it can only send weight, nothing else.')}</Typography>
          {key && <Typography variant="body2" sx={{ fontWeight: 600 }}>{key.lastUsedAt ? t('Last received {date}', { date: formatDate(key.lastUsedAt, { dateStyle: 'medium', timeStyle: 'short' }) }) : t('Nothing received yet')}</Typography>}
          <Typography variant="subtitle2">{t('1. Create the key')}</Typography>
          {fresh ? (
            <Alert severity="warning">{t('Copy the key now. It is shown only once.')}</Alert>
          ) : (
            <Box>
              <Button variant={key ? 'outlined' : 'contained'} loading={busy} onClick={() => void create()}>
                {key ? t('Create new key') : t('Create key')}
              </Button>
              {key && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                  {t('A new key replaces the old one. Then change it in the Shortcut too.')}
                </Typography>
              )}
            </Box>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          {fresh && <CopyField name={t('Key')} value={fresh} />}
          <CopyField name={t('Address')} value={`${window.location.origin}/api/scale`} />
          <Typography variant="subtitle2">{t('2. Build the Shortcut')}</Typography>
          <Steps
            list={[
              t('Shortcuts app: tap + and add the action “Find Health Samples”.'),
              t('Set: Type is Weight, sort by Start Date, latest first, limit 1.'),
              t('Add the action “Get Contents of URL” and paste the address from above.'),
              t('Open its details: Method POST, Request Body JSON.'),
              t('Add three text fields: “key” with the key from above, “kg” with the health samples and “date” with the health samples.'),
              t('Tap the variable: choose Value for “kg” and Start Date for “date”.'),
              t('Run it once with the play button and allow access to weight. “saved” in the answer means it worked.'),
            ]}
          />
          <Typography variant="subtitle2">{t('3. Let it run by itself')}</Typography>
          <Typography variant="body2">{t("Automation tab: +, App, choose your scale's app, “Is Closed”, “Run Immediately”, then pick the Shortcut.")}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('The iPhone must be unlocked, Health stays closed otherwise. The first reading of a day counts, later ones are ignored.')}
          </Typography>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

const Steps = ({ list }: { list: string[] }) => (
  <Stack component="ol" spacing={1} sx={{ m: 0, pl: 2.75 }}>
    {list.map((x) => (
      <Typography key={x} component="li" variant="body2">
        {x}
      </Typography>
    ))}
  </Stack>
);

function CopyField({ name, value }: { name: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1, border: 1, borderColor: 'divider', borderRadius: 1, pl: 1.5 }}>
      <Box sx={{ flexGrow: 1, minWidth: 0, py: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {copied ? t('Copied') : name}
        </Typography>
        <Box sx={{ fontFamily: 'monospace', fontSize: '0.8rem', wordBreak: 'break-all' }}>{value}</Box>
      </Box>
      <IconButton onClick={() => void navigator.clipboard?.writeText(value).then(() => setCopied(true))} aria-label={t('Copy {name}', { name })}>
        <CopyIcon />
      </IconButton>
    </Stack>
  );
}
