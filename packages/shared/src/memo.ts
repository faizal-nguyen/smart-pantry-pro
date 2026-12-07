export interface BoundedMemoOptions {
  /** Longer keys (a whole recipe step, say) are computed without being kept. */
  maxKeyLength?: number;
}

/**
 * Caches a pure function of one string, keeping at most `max` results (V11-03 E1).
 *
 * Two generations of ⌊max / 2⌋ results: a hit in the recent generation is a
 * single Map read, a result found in the older generation is carried into the
 * recent one, and the older generation is dropped in one piece. A long-lived
 * API instance or browser tab never grows without bound. A failed computation
 * is not kept. (A per-hit least-recently-used reorder made the E0 bench slower
 * than no cache at all.)
 */
export function boundedMemo<T>(compute: (value: string) => T, max: number, options: BoundedMemoOptions = {}): (value: string) => T {
  if (!Number.isInteger(max) || max < 1) throw new RangeError('boundedMemo needs a bound of at least 1');
  const maxKeyLength = options.maxKeyLength ?? Infinity;
  const generationSize = Math.max(1, Math.floor(max / 2));
  let recent = new Map<string, T>();
  let older = new Map<string, T>();
  const keep = (value: string, result: T): T => {
    recent.set(value, result);
    if (recent.size >= generationSize) {
      older = recent;
      recent = new Map();
    }
    return result;
  };
  return (value: string): T => {
    if (typeof value === 'string' && value.length > maxKeyLength) return compute(value);
    const hit = recent.get(value);
    if (hit !== undefined || recent.has(value)) return hit as T;
    if (older.has(value)) return keep(value, older.get(value) as T);
    return keep(value, compute(value));
  };
}
