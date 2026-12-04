'use client';

import { useEffect, useState } from 'react';
import { loadedStyleEngine, loadStyleEngine, type StudioStyleEngine } from './render/photo-style.js';

/** What a screen shows when Fabric could not be loaded: why, and the next step. */
export const STYLE_LOAD_FAILED =
  'The photo styles could not be loaded, so styled photos show without their style here. Check the connection and reload the page.';

/**
 * Fabric's filters for a screen (#280), loaded the first time `needed` is
 * true and shared by every screen after (`loadStyleEngine`). Null until they
 * arrive: the screen draws plain meanwhile, then again with the styles.
 *
 * A failure is reported through `onError` with `STYLE_LOAD_FAILED`, never
 * swallowed: a preview that quietly dropped a style would look like a print
 * that has none.
 */
export function useStyleEngine(needed: boolean, onError?: (message: string) => void): StudioStyleEngine | null {
  const [engine, setEngine] = useState<StudioStyleEngine | null>(loadedStyleEngine);

  useEffect(() => {
    if (!needed || engine) return;
    let cancelled = false;
    loadStyleEngine().then(
      (loaded) => {
        if (!cancelled) setEngine(loaded);
      },
      () => {
        if (!cancelled) onError?.(STYLE_LOAD_FAILED);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [needed, engine, onError]);

  return engine;
}
