/** Colour schemes of the app. Each one has a light and a dark side; theme.ts turns it into the MUI theme and CSS variables. */
export type SchemeId = 'morgenluft' | 'startnummer' | 'kobalt' | 'tanne' | 'warnweste';

export interface Side {
  /** page and card background */
  bg: string;
  paper: string;
  /** text, rules, main buttons (dark side: buttons use `button`) */
  ink: string;
  soft: string;
  line: string;
  button: string;
  onButton: string;
  /** header band, its text, the bib on it, bars inside the band */
  band: string;
  onBand: string;
  bib: string;
  bibShade: string;
  bandTrack: string;
  bandAccent: string;
  bandRun: string;
  bandThird: string;
  /** today, done, fast sessions */
  accent: string;
  onAccent: string;
  /** easy and long runs, links */
  run: string;
  onRun: string;
  /** your position on the map and avatars, under white */
  you: string;
}

export interface Scheme {
  name: string;
  /** ink on the bib, in both modes */
  bibInk: string;
  /** map tint: hue rotation in degrees and strength (0 = grey) */
  tiles: [hue: number, strength: number];
  light: Side;
  dark: Side;
}

export const SCHEMES: Record<SchemeId, Scheme> = {
  morgenluft: {
    name: 'Morning air',
    bibInk: '#10244A',
    tiles: [170, 1],
    light: { bg: '#FFFFFF', paper: '#FFFFFF', ink: '#10244A', soft: '#475674', line: '#D5DDE8', button: '#10244A', onButton: '#FFFFFF', band: '#A9DCF7', onBand: '#10244A', bib: '#FFFFFF', bibShade: '#74B4DB', bandTrack: '#10244A', bandAccent: '#FF7A5C', bandRun: '#4BA3E3', bandThird: '#FFC933', accent: '#FF7A5C', onAccent: '#10244A', run: '#1B6FC2', onRun: '#FFFFFF', you: '#D9482A' },
    dark: { bg: '#0B1730', paper: '#13233F', ink: '#EAF4FC', soft: '#A8B8CF', line: '#2C3D5C', button: '#A9DCF7', onButton: '#10244A', band: '#17325C', onBand: '#EAF4FC', bib: '#A9DCF7', bibShade: '#4C7FA3', bandTrack: '#0B1730', bandAccent: '#FF7A5C', bandRun: '#4BA3E3', bandThird: '#FFC933', accent: '#FF7A5C', onAccent: '#10244A', run: '#7CC0F2', onRun: '#10244A', you: '#E0522F' },
  },
  startnummer: {
    name: 'Race bib',
    bibInk: '#111111',
    tiles: [0, 0],
    light: { bg: '#FFFFFF', paper: '#FFFFFF', ink: '#111111', soft: '#4A4A4A', line: '#D9D9D9', button: '#111111', onButton: '#FFFFFF', band: '#D8321A', onBand: '#FFFFFF', bib: '#FFFFFF', bibShade: '#A82412', bandTrack: '#7E1B0D', bandAccent: '#FFFFFF', bandRun: '#FFB3A3', bandThird: '#FFC933', accent: '#D8321A', onAccent: '#FFFFFF', run: '#5C6670', onRun: '#FFFFFF', you: '#D8321A' },
    dark: { bg: '#121212', paper: '#1E1E1E', ink: '#F5F5F5', soft: '#B8B8B8', line: '#3A3A3A', button: '#F5F5F5', onButton: '#111111', band: '#8E1F0F', onBand: '#FFFFFF', bib: '#F7EDEA', bibShade: '#5C1409', bandTrack: '#4A1007', bandAccent: '#FFFFFF', bandRun: '#FFB3A3', bandThird: '#FFC933', accent: '#FF6B52', onAccent: '#111111', run: '#AAB4BE', onRun: '#111111', you: '#D8321A' },
  },
  kobalt: {
    name: 'Cobalt',
    bibInk: '#0C1440',
    tiles: [195, 1],
    light: { bg: '#FFFFFF', paper: '#FFFFFF', ink: '#0C1440', soft: '#474D6B', line: '#D6DAEA', button: '#0C1440', onButton: '#FFFFFF', band: '#1D3FE0', onBand: '#FFFFFF', bib: '#FFFFFF', bibShade: '#142EA8', bandTrack: '#0C1B6B', bandAccent: '#FFD43B', bandRun: '#A9BBFF', bandThird: '#FF9C85', accent: '#FFD43B', onAccent: '#0C1440', run: '#1D3FE0', onRun: '#FFFFFF', you: '#1D3FE0' },
    dark: { bg: '#0A1030', paper: '#141C48', ink: '#EEF1FF', soft: '#AEB6DA', line: '#2E3868', button: '#FFD43B', onButton: '#0C1440', band: '#1B2E9E', onBand: '#FFFFFF', bib: '#FFD43B', bibShade: '#8C741F', bandTrack: '#0A1030', bandAccent: '#FFD43B', bandRun: '#A9BBFF', bandThird: '#FF9C85', accent: '#FFD43B', onAccent: '#0C1440', run: '#93A8FF', onRun: '#0C1440', you: '#3D5CF0' },
  },
  tanne: {
    name: 'Fir',
    bibInk: '#0E2A22',
    tiles: [90, 0.8],
    light: { bg: '#FFFFFF', paper: '#FFFFFF', ink: '#0E2A22', soft: '#465A52', line: '#D5DEDA', button: '#0E2A22', onButton: '#FFFFFF', band: '#12493A', onBand: '#FFFFFF', bib: '#FFFFFF', bibShade: '#0A3025', bandTrack: '#07231B', bandAccent: '#FF9A52', bandRun: '#8FCBB4', bandThird: '#FFE08A', accent: '#FF9A52', onAccent: '#0E2A22', run: '#22785E', onRun: '#FFFFFF', you: '#BF5410' },
    dark: { bg: '#0B1D17', paper: '#132B23', ink: '#EAF4EF', soft: '#A9BDB4', line: '#2B463C', button: '#FF9A52', onButton: '#0E2A22', band: '#12493A', onBand: '#FFFFFF', bib: '#E4F0E9', bibShade: '#5F8776', bandTrack: '#07231B', bandAccent: '#FF9A52', bandRun: '#8FCBB4', bandThird: '#FFE08A', accent: '#FF9A52', onAccent: '#0E2A22', run: '#7FCBAA', onRun: '#0E2A22', you: '#C95C16' },
  },
  warnweste: {
    name: 'High-vis',
    bibInk: '#14170F',
    tiles: [0, 0],
    light: { bg: '#FFFFFF', paper: '#FFFFFF', ink: '#14170F', soft: '#4B4F42', line: '#DADDCF', button: '#14170F', onButton: '#D6F32F', band: '#D6F32F', onBand: '#14170F', bib: '#FFFFFF', bibShade: '#A3BC14', bandTrack: '#14170F', bandAccent: '#D6F32F', bandRun: '#FFFFFF', bandThird: '#FF9A7A', accent: '#D6F32F', onAccent: '#14170F', run: '#5E7000', onRun: '#FFFFFF', you: '#14170F' },
    dark: { bg: '#121410', paper: '#1E2219', ink: '#F4F6EC', soft: '#B5BAA8', line: '#3A4030', button: '#D6F32F', onButton: '#14170F', band: '#272D1F', onBand: '#F4F6EC', bib: '#D6F32F', bibShade: '#6E7D1C', bandTrack: '#0B0D08', bandAccent: '#D6F32F', bandRun: '#FFFFFF', bandThird: '#FF9A7A', accent: '#D6F32F', onAccent: '#14170F', run: '#A9B97A', onRun: '#14170F', you: '#5E7000' },
  },
};

export const DEFAULT_SCHEME: SchemeId = 'morgenluft';
export const isSchemeId = (x: unknown): x is SchemeId => typeof x === 'string' && Object.hasOwn(SCHEMES, x);
