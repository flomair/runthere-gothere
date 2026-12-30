import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { C, DISPLAY } from '../theme';

/** The coloured band at the top of a page: title, a short note or action on the right, then the page's main number. */
export function PageBand({ title, right, large, children }: { title: string; /** the title is the page's main line */ large?: boolean; right?: ReactNode; children?: ReactNode }) {
  return (
    <Box>
      <Box
        sx={{
          mt: { xs: -1.5, sm: -3 },
          pt: { xs: 0.5, sm: 1.5 },
          pb: children ? 2.5 : 1.5,
          bgcolor: C.band,
          color: C.bandInk,
          // the colour runs to both edges of the window
          boxShadow: `0 0 0 100vmax ${C.band}`,
          clipPath: 'inset(0 -100vmax)',
        }}
      >
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, minHeight: 40 }}>
          <Typography component="h1" sx={large ? { flexGrow: 1, fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.9rem', lineHeight: 1.1 } : { flexGrow: 1, fontWeight: 600, fontSize: '1.15rem' }}>
            {title}
          </Typography>
          {right}
        </Stack>
        {children}
      </Box>
    </Box>
  );
}

/** A race bib: pin holes, the race, a big number, two facts below. */
export function Bib({ name, prefix, value, left, right, note, small, onClick }: { name: string; prefix?: string; value: string; left?: string; right?: string; note?: string; small?: boolean; onClick?: () => void }) {
  const hole = <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--rtgt-bib-hole)', flexShrink: 0, border: '1px solid rgb(16 36 74 / 25%)' }} />;
  const body = (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', gap: small ? 0.5 : 1, minHeight: small ? 34 : 0, width: '100%' }}>
        {hole}
        <Typography component="span" noWrap={!small} sx={{ flexGrow: 1, minWidth: 0, textAlign: 'center', fontWeight: 600, fontSize: small ? '0.82rem' : '0.88rem', lineHeight: 1.2 }}>
          {name}
        </Typography>
        {hole}
      </Stack>
      <Typography component="span" sx={{ display: 'block', textAlign: 'center', fontFamily: DISPLAY, fontWeight: 600, fontSize: small ? 'clamp(2.3rem, 14vw, 3.8rem)' : 'clamp(4.2rem, 25vw, 6.5rem)', lineHeight: 1, letterSpacing: '-0.015em', whiteSpace: 'nowrap', my: 0.25 }}>
        {prefix && (
          <Box component="span" sx={{ fontFamily: 'inherit', fontSize: small ? '0.34em' : '0.24em', letterSpacing: 0, mr: '0.3em' }}>
            {prefix}
          </Box>
        )}
        {value}
      </Typography>
      {(left || right) && (
        <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1, width: '100%', fontSize: '0.88rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
          <span>{left}</span>
          <span>{right}</span>
        </Stack>
      )}
      {note && <Box sx={{ fontSize: '0.88rem', fontWeight: 500 }}>{note}</Box>}
    </>
  );
  // the bib stays light in dark mode, so its ink stays dark
  const sx = { display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', width: '100%', minWidth: 0, textAlign: 'left', bgcolor: C.bib, color: C.bibInk, borderRadius: '10px', px: small ? 1.25 : 2.25, py: 1.5, boxShadow: '0 7px 0 -3px var(--rtgt-bib-shade)' } as const;
  return onClick ? (
    <ButtonBase onClick={onClick} sx={sx}>
      {body}
    </ButtonBase>
  ) : (
    <Box sx={sx}>{body}</Box>
  );
}
