import { Box, ButtonBase, Dialog, DialogContent, DialogTitle, IconButton, Stack, ToggleButton, ToggleButtonGroup, Typography, useColorScheme } from '@mui/material';
import { Check as CheckIcon, Close as CloseIcon } from '../icons';
import { t } from '../lib/i18n';
import { setScheme, useScheme } from '../lib/scheme';
import { SCHEMES, type SchemeId } from '../schemes';
import { C, DISPLAY } from '../theme';

/** Colour scheme and light/dark mode; both apply at once and are kept on this device. */
export default function AppearanceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const scheme = useScheme();
  const { mode, systemMode, setMode } = useColorScheme();
  const side = (mode === 'system' ? systemMode : mode) === 'dark' ? 'dark' : 'light';
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', pr: 1.5 }}>
        <Box component="span" sx={{ flexGrow: 1 }}>
          {t('Appearance')}
        </Box>
        <IconButton onClick={onClose} aria-label={t('Close')}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <ToggleButtonGroup exclusive fullWidth value={mode ?? 'system'} onChange={(_, m: 'light' | 'dark' | 'system' | null) => m && setMode(m)} aria-label={t('Light or dark')}>
          <ToggleButton value="light">{t('Light')}</ToggleButton>
          <ToggleButton value="dark">{t('Dark')}</ToggleButton>
          <ToggleButton value="system">{t('Automatic')}</ToggleButton>
        </ToggleButtonGroup>
        <Stack role="radiogroup" aria-label={t('Colour scheme')} spacing={1.25} sx={{ mt: 2 }}>
          {(Object.keys(SCHEMES) as SchemeId[]).map((id) => {
            const s = SCHEMES[id];
            const x = s[side];
            const on = id === scheme;
            return (
              <ButtonBase key={id} role="radio" aria-checked={on} onClick={() => setScheme(id)} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, p: 1, borderRadius: '10px', border: 2, borderColor: on ? C.ink : 'divider', textAlign: 'left' }}>
                {/* a small bib on its band, with the bottom bar's colours below */}
                <Box aria-hidden sx={{ width: 92, flexShrink: 0, borderRadius: '4px', overflow: 'hidden', border: `1px solid ${x.line}` }}>
                  <Box sx={{ bgcolor: x.band, p: 0.75 }}>
                    <Box sx={{ bgcolor: x.bib, color: s.bibInk, borderRadius: '3px', textAlign: 'center', fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.4rem', lineHeight: 1.25, boxShadow: `0 3px 0 -1px ${x.bibShade}` }}>1:59</Box>
                  </Box>
                  <Stack direction="row" sx={{ height: 12 }}>
                    {[x.ink, x.accent, x.run].map((c) => (
                      <Box key={c} sx={{ flex: 1, bgcolor: c }} />
                    ))}
                  </Stack>
                </Box>
                <Typography sx={{ flexGrow: 1, fontWeight: 600 }}>{t(s.name)}</Typography>
                {on && <CheckIcon />}
              </ButtonBase>
            );
          })}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          {t('Saved on this device.')}
        </Typography>
      </DialogContent>
    </Dialog>
  );
}
