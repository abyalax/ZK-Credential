import { type RefObject, useCallback, useEffect, useState } from 'react';

/**
 * Fullscreen for one element. It uses the browser Fullscreen API and falls back to a fixed overlay where that API is
 * missing or refused (iOS Safari does not allow it for arbitrary elements). Escape closes the overlay fallback; the
 * browser already handles Escape for the native mode.
 */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [native, setNative] = useState(false);
  const [overlay, setOverlay] = useState(false);

  useEffect(() => {
    const element = ref.current;
    const sync = () => setNative(element !== null && document.fullscreenElement === element);
    document.addEventListener('fullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      if (element && document.fullscreenElement === element) document.exitFullscreen().catch(() => undefined);
    };
  }, [ref]);

  useEffect(() => {
    if (!overlay) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOverlay(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [overlay]);

  const toggle = useCallback(async () => {
    const element = ref.current;
    if (!element) return;
    if (document.fullscreenElement === element) return document.exitFullscreen();
    if (overlay) return setOverlay(false);
    try {
      if (!element.requestFullscreen) throw new Error('Fullscreen API unavailable');
      await element.requestFullscreen();
    } catch {
      setOverlay(true);
    }
  }, [ref, overlay]);

  return { active: native || overlay, toggle };
}
