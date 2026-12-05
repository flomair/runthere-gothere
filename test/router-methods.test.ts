import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vercel only routes the methods api/router.ts exports, so every method a route handles must be exported there. */
describe('api router', () => {
  it('exports every HTTP method that a route handles', () => {
    const router = readFileSync('api/router.ts', 'utf8');
    const exported = new Set([...router.matchAll(/^export const (GET|POST|PUT|PATCH|DELETE)\b/gm)].map((m) => m[1]));
    const used = new Set<string>();
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.ts')) for (const m of readFileSync(p, 'utf8').matchAll(/^export const (GET|POST|PUT|PATCH|DELETE)\b/gm)) used.add(m[1]);
      }
    };
    walk('routes');
    expect([...used].filter((m) => !exported.has(m))).toEqual([]);
  });
});
