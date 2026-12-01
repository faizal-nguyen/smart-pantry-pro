import { useMediaQuery } from './useMediaQuery';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Whether the system asks for reduced motion, followed as it changes. */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery(QUERY);
}
