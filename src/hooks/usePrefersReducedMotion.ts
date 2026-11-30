import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Whether the system asks for reduced motion, followed as it changes. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(QUERY).matches === true);
  useEffect(() => {
    const list = window.matchMedia?.(QUERY);
    if (!list) return undefined;
    const update = () => setReduced(list.matches);
    update();
    // Older Safari only knows addListener.
    if (list.addEventListener) list.addEventListener('change', update); else list.addListener?.(update);
    return () => { if (list.removeEventListener) list.removeEventListener('change', update); else list.removeListener?.(update); };
  }, []);
  return reduced;
}
