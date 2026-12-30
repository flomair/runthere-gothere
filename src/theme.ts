import { createTheme } from '@mui/material/styles';
import { SCHEMES, type SchemeId, type Side } from './schemes';

/**
 * Design "race bib": a coloured header band with white bibs, rules instead of shadows, tight corners,
 * big numbers in Barlow Condensed and everything else in Barlow. The colours come from the chosen
 * scheme (schemes.ts). Its accent only marks what matters: today, fast sessions, done, progress.
 */
export const DISPLAY = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
/** Selected run / rating stars. */
export const HIGHLIGHT = '#FFC933';
/** Only for the "Connect with Strava" button (Strava brand guidelines). */
export const STRAVA_ORANGE = '#fc4c02';

/** Theme-aware tokens as CSS variables (set by themeFor) for SVG, canvas-free markup and inline styles. */
export const C = {
  brand: 'var(--rtgt-brand)',
  you: 'var(--rtgt-you)',
  dest: 'var(--rtgt-dest)',
  track: 'var(--rtgt-track)',
  heroBg: 'var(--rtgt-hero-bg)',
  band: 'var(--rtgt-band)',
  bandInk: 'var(--rtgt-band-ink)',
  bib: 'var(--rtgt-bib)',
  bibInk: 'var(--rtgt-bib-ink)',
  ink: 'var(--rtgt-ink)',
  accent: 'var(--rtgt-accent)',
  onAccent: 'var(--rtgt-on-accent)',
  run: 'var(--rtgt-run)',
  onRun: 'var(--rtgt-on-run)',
  bandTrack: 'var(--rtgt-band-track)',
  bandAccent: 'var(--rtgt-band-accent)',
  bandRun: 'var(--rtgt-band-run)',
  bandThird: 'var(--rtgt-band-third)',
};

const SANS = '"Barlow", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const cssVars = (x: Side, bibInk: string, [hue, strength]: [number, number], dark: boolean) => ({
  '--rtgt-brand': x.ink,
  '--rtgt-ink': x.ink,
  '--rtgt-you': x.you,
  '--rtgt-dest': dark ? '#4FD1B5' : '#0F7F69',
  '--rtgt-track': `color-mix(in srgb, ${x.ink} 30%, transparent)`,
  '--rtgt-band': x.band,
  '--rtgt-band-ink': x.onBand,
  '--rtgt-band-track': x.bandTrack,
  '--rtgt-band-accent': x.bandAccent,
  '--rtgt-band-run': x.bandRun,
  '--rtgt-band-third': x.bandThird,
  '--rtgt-bib': x.bib,
  '--rtgt-bib-ink': bibInk,
  '--rtgt-bib-hole': x.bib === x.accent ? x.band : x.accent,
  '--rtgt-bib-shade': x.bibShade,
  // white text sits on it
  '--rtgt-hero-bg': dark ? x.band : x.ink,
  '--rtgt-accent': x.accent,
  '--rtgt-on-accent': x.onAccent,
  '--rtgt-run': x.run,
  '--rtgt-on-run': x.onRun,
  '--rtgt-tile-hue': `${hue}deg`,
  '--rtgt-tile-tint': strength,
});

const palette = (x: Side) => ({
  primary: { main: x.button, contrastText: x.onButton },
  secondary: { main: x.run, contrastText: x.onRun },
  background: { default: x.bg, paper: x.paper },
  text: { primary: x.ink, secondary: x.soft },
  divider: x.line,
  action: { hover: `${x.ink}0D`, selected: `${x.ink}1A` },
});

const make = (id: SchemeId) => {
  const { light, dark, bibInk, tiles } = SCHEMES[id];
  return createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: { palette: { ...palette(light), success: { main: '#0F7F69', contrastText: '#fff' }, info: { main: '#3D6FA8' } } },
    dark: { palette: { ...palette(dark), success: { main: '#4FD1B5', contrastText: '#10244A' }, info: { main: '#7FA7D6' } } },
  },
  shape: { borderRadius: 6 },
  typography: {
    fontFamily: SANS,
    fontWeightRegular: 500,
    h1: { fontFamily: DISPLAY, fontWeight: 800, letterSpacing: '-0.005em' },
    h2: { fontFamily: DISPLAY, fontWeight: 800, letterSpacing: '-0.005em' },
    h3: { fontFamily: DISPLAY, fontWeight: 800, letterSpacing: '-0.005em' },
    h4: { fontFamily: DISPLAY, fontWeight: 800, letterSpacing: '-0.005em' },
    h5: { fontFamily: DISPLAY, fontWeight: 700, letterSpacing: 0, fontSize: '1.9rem', lineHeight: 1.15 },
    h6: { fontFamily: DISPLAY, fontWeight: 700, letterSpacing: 0, fontSize: '1.4rem', lineHeight: 1.2 },
    subtitle2: { fontWeight: 650 },
    overline: { fontWeight: 650, letterSpacing: '0.12em', fontSize: '0.7rem' },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: '0' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': cssVars(light, bibInk, tiles, false),
        ':root.dark': cssVars(dark, bibInk, tiles, true),
        body: { WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale' },
        '::selection': { background: 'color-mix(in srgb, var(--rtgt-accent) 40%, transparent)' },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: 6,
          border: '1px solid',
          borderColor: theme.vars ? theme.vars.palette.divider : theme.palette.divider,
          boxShadow: 'none',
          backgroundImage: 'none',
          transition: 'box-shadow .3s ease, transform .3s ease, border-color .3s ease',
        }),
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 6,
          paddingInline: 18,
          transition: 'transform .15s ease, background-color .2s ease, box-shadow .2s ease',
          '&:active': { transform: 'scale(0.97)' },
          variants: [
            { props: { size: 'small' }, style: { paddingInline: 12 } },
            { props: { size: 'large' }, style: { paddingInline: 24, minHeight: 48 } },
            { props: { variant: 'outlined' }, style: { borderWidth: 2, borderColor: 'currentColor', '&:hover': { borderWidth: 2 } } },
          ],
        },
      },
    },
    MuiButtonBase: { styleOverrides: { root: { fontFamily: 'inherit' } } },
    MuiIconButton: { styleOverrides: { root: { transition: 'background-color .2s ease, transform .15s ease', '&:active': { transform: 'scale(0.92)' } } } },
    MuiAvatar: { styleOverrides: { colorDefault: { backgroundColor: 'var(--rtgt-you)', color: '#fff', fontWeight: 600 } } },
    MuiBadge: { styleOverrides: { colorPrimary: { backgroundColor: 'var(--rtgt-you)', color: '#fff' }, colorSecondary: { backgroundColor: 'var(--rtgt-you)', color: '#fff' } } },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          borderRadius: 4,
          variants: [
            // filled chips: soft tint
            { props: { variant: 'filled', color: 'default' }, style: { backgroundColor: 'color-mix(in srgb, var(--rtgt-run) 16%, transparent)', color: 'inherit' } },
          ],
        },
        outlined: { borderColor: 'var(--mui-palette-divider)' },
      },
    },
    MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, fontSize: '0.95rem', minHeight: 44 } } },
    MuiTabs: { styleOverrides: { indicator: { height: 4, backgroundColor: 'var(--rtgt-accent)' } } },
    MuiLinearProgress: { styleOverrides: { root: { borderRadius: 0, height: 8 }, bar: { borderRadius: 0 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 8 } } },
    MuiAppBar: { defaultProps: { elevation: 0 } },
    // above the bottom navigation (BottomNav.tsx)
    MuiSnackbar: { styleOverrides: { root: { bottom: 'calc(92px + env(safe-area-inset-bottom)) !important' } } },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 6, alignItems: 'center' },
        standard: { border: '1px solid var(--mui-palette-divider)' },
      },
    },
    MuiTooltip: { styleOverrides: { tooltip: { borderRadius: 8, fontWeight: 500 } } },
    MuiTextField: { defaultProps: { variant: 'outlined' } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 6 } } },
  },
});
};

const cache = new Map<SchemeId, ReturnType<typeof make>>();
/** The MUI theme of a colour scheme (light and dark). */
export function themeFor(id: SchemeId) {
  let th = cache.get(id);
  if (!th) cache.set(id, (th = make(id)));
  return th;
}
