import { useEffect, useState } from 'react';

/** Whether a media query matches, followed as it changes; false where the browser cannot tell. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query)?.matches === true);
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return undefined;
    const update = () => setMatches(list.matches);
    update();
    // Older Safari only knows addListener.
    if (list.addEventListener) list.addEventListener('change', update); else list.addListener?.(update);
    return () => { if (list.removeEventListener) list.removeEventListener('change', update); else list.removeListener?.(update); };
  }, [query]);
  return matches;
}

/** A mouse or a trackpad: where the native drag and drop is offered (never on touch, where buttons do it). */
export const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';
