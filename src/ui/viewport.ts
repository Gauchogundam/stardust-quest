import { useEffect } from 'react';

export interface ViewportLike {
  innerHeight: number;
  visualViewport?: { height: number; offsetTop: number } | null;
  document: { documentElement: { style: { setProperty: (name: string, value: string) => void } } };
}

/**
 * Keep position:fixed bottom UI (the tab bar) above the visible bottom of the screen.
 * On Chrome/Edge Android the browser toolbar shows and hides as you scroll; that shrinks
 * the visual viewport but often leaves 100dvh / position:fixed at the layout viewport,
 * which drops the menu behind the browser's buttons. --vv-bottom is that gap.
 */
export function syncVisualViewportInset(win: ViewportLike = globalThis as unknown as ViewportLike) {
  const root = win.document.documentElement;
  const vv = win.visualViewport;
  if (!vv) {
    root.style.setProperty('--vv-bottom', '0px');
    return 0;
  }
  const gap = Math.max(0, Math.round(win.innerHeight - vv.height - vv.offsetTop));
  root.style.setProperty('--vv-bottom', `${gap}px`);
  return gap;
}

export function useVisualViewportInset() {
  useEffect(() => {
    const sync = () => syncVisualViewportInset();
    sync();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    return () => {
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);
}
