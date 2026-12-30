import { useSyncExternalStore } from 'react';
import { DEFAULT_SCHEME, SCHEMES, type SchemeId, isSchemeId } from '../schemes';

/** The chosen colour scheme (per device, like dark mode). */
const KEY = 'rtgt.scheme';
const listeners = new Set<() => void>();

let current: SchemeId = (() => {
  try {
    const v = localStorage.getItem(KEY);
    return isSchemeId(v) ? v : DEFAULT_SCHEME;
  } catch {
    return DEFAULT_SCHEME;
  }
})();

export const getScheme = () => current;
/** The scheme's hex values, for canvas and WebGL, which cannot read CSS variables. */
export const schemeColors = () => SCHEMES[current];

export function setScheme(id: SchemeId) {
  current = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export const useScheme = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, getScheme);
