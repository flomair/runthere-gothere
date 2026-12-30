import { describe, expect, it } from 'vitest';
import { DEFAULT_SCHEME, SCHEMES, type Side, isSchemeId } from '../src/schemes';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('colour schemes', () => {
  it('knows its ids', () => {
    expect(isSchemeId(DEFAULT_SCHEME)).toBe(true);
    expect(isSchemeId('toString')).toBe(false);
    expect(isSchemeId(null)).toBe(false);
  });
  it('keeps every text readable (4.5:1) and every mark visible (3:1)', () => {
    const bad: string[] = [];
    for (const [id, s] of Object.entries(SCHEMES))
      for (const mode of ['light', 'dark'] as const) {
        const x: Side = s[mode];
        const text: [string, string, string][] = [['ink/bg', x.ink, x.bg], ['ink/paper', x.ink, x.paper], ['soft/bg', x.soft, x.bg], ['soft/paper', x.soft, x.paper], ['button', x.onButton, x.button], ['band', x.onBand, x.band], ['bib', s.bibInk, x.bib], ['accent', x.onAccent, x.accent], ['run', x.onRun, x.run], ['link', x.run, x.paper], ['hero', '#FFFFFF', mode === 'dark' ? x.band : x.ink]];
        const marks: [string, string, string][] = [['you', '#FFFFFF', x.you], ['bandAccent', x.bandAccent, x.bandTrack], ['bandRun', x.bandRun, x.bandTrack], ['bandThird', x.bandThird, x.bandTrack]];
        for (const [n, a, b] of text) if (contrast(a, b) < 4.5) bad.push(`${id} ${mode} ${n} ${contrast(a, b).toFixed(2)}`);
        for (const [n, a, b] of marks) if (contrast(a, b) < 3) bad.push(`${id} ${mode} ${n} ${contrast(a, b).toFixed(2)}`);
      }
    expect(bad).toEqual([]);
  });
});
