import { boundedMemo, ingredientNameTokens, normalizeIngredientName } from '@smart/shared';

describe('boundedMemo', () => {
  it('returns the wrapped result and computes each key once', () => {
    const compute = jest.fn((value: string) => value.toUpperCase());
    const memo = boundedMemo(compute, 10);
    expect(memo('pates')).toBe('PATES');
    expect(memo('pates')).toBe('PATES');
    expect(compute).toHaveBeenCalledTimes(1);
  });

  it('keeps recently used results and drops results unused for two generations', () => {
    const compute = jest.fn((value: string) => value.length);
    const memo = boundedMemo(compute, 4); // two generations of two results
    memo('a'); memo('b'); // the first generation is full and becomes the older one
    memo('a'); // found in the older generation, kept in the recent one
    memo('c'); // the recent generation is full: "b" is dropped
    memo('d');
    expect(compute).toHaveBeenCalledTimes(4);
    memo('a');
    expect(compute).toHaveBeenCalledTimes(4);
    memo('b');
    expect(compute).toHaveBeenCalledTimes(5);
  });

  it('never keeps more results than its bound', () => {
    const compute = jest.fn((value: string) => value);
    const memo = boundedMemo(compute, 10);
    for (let index = 0; index < 100; index++) memo(String(index));
    compute.mockClear();
    for (let index = 0; index < 90; index++) memo(String(index));
    expect(compute).toHaveBeenCalledTimes(90);
  });

  it('keeps at most `max` results, odd bounds included', () => {
    for (const max of [1, 3, 10]) {
      const compute = jest.fn((value: string) => value);
      const memo = boundedMemo(compute, max);
      for (let index = 0; index < 50; index++) memo(String(index));
      compute.mockClear();
      for (let index = 49; index >= 0; index--) memo(String(index));
      const hits = 50 - compute.mock.calls.length;
      expect(hits).toBeGreaterThanOrEqual(1);
      expect(hits).toBeLessThanOrEqual(max);
    }
  });

  it('caches null and undefined results', () => {
    const compute = jest.fn((value: string) => (value === 'none' ? null : undefined));
    const memo = boundedMemo(compute, 10);
    expect(memo('none')).toBeNull();
    expect(memo('none')).toBeNull();
    expect(memo('other')).toBeUndefined();
    expect(memo('other')).toBeUndefined();
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it('does not cache a failed computation', () => {
    let calls = 0;
    const memo = boundedMemo((value: string) => { calls += 1; if (calls === 1) throw new Error('boom'); return value; }, 10);
    expect(() => memo('x')).toThrow('boom');
    expect(memo('x')).toBe('x');
    expect(calls).toBe(2);
  });

  it('computes long keys without keeping them', () => {
    const compute = jest.fn((value: string) => value.length);
    const memo = boundedMemo(compute, 10, { maxKeyLength: 5 });
    memo('court'); memo('court');
    memo('bien trop long'); memo('bien trop long');
    expect(compute).toHaveBeenCalledTimes(3);
  });

  it('refuses a bound below one', () => {
    expect(() => boundedMemo((value: string) => value, 0)).toThrow();
  });
});

describe('cached name helpers', () => {
  const reference = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

  it('normalizes names exactly as before the cache', () => {
    for (const value of ['  Pâtes  Fraîches ', 'ŒUF', 'Crème brûlée', '味噌', '', 'Pâtes  Fraîches']) {
      expect(normalizeIngredientName(value)).toBe(reference(value));
      expect(normalizeIngredientName(value)).toBe(reference(value));
    }
  });

  const oldTokens = (value: string) => reference(value)
    .replace(/[œæđðøłß]/g, letter => ({ 'œ': 'oe', 'æ': 'ae', 'đ': 'd', 'ð': 'd', 'ø': 'o', 'ł': 'l', 'ß': 'ss' } as Record<string, string>)[letter])
    .split(/[^a-z0-9]+/).filter(Boolean)
    .map(token => token.length > 3 && /[sx]$/.test(token) ? token.slice(0, -1) : token);
  const samples = ['Pommes de terre', 'Bœuf bourguignon', 'Crème fraîche épaisse', 'riz', 'Oignons rouges', 'Đường', 'gras',
    'Faire revenir les oignons 5 minutes dans le beurre, puis ajouter les tomates et laisser mijoter à feu doux.'.repeat(4)];

  it('splits names into the same words as before the cache, long text included', () => {
    for (const value of samples) {
      expect(ingredientNameTokens(value)).toEqual(oldTokens(value));
      expect(ingredientNameTokens(value)).toEqual(oldTokens(value));
      expect(normalizeIngredientName(value)).toBe(reference(value));
    }
  });

  it('fails on a non-string input exactly as before', () => {
    expect(() => normalizeIngredientName(undefined as unknown as string)).toThrow(TypeError);
    expect(() => ingredientNameTokens(null as unknown as string)).toThrow(TypeError);
  });

  it('returns a fresh token array on every call', () => {
    const first = ingredientNameTokens('Pommes de terre');
    expect(first).toEqual(['pomme', 'de', 'terre']);
    first.push('mutated');
    first[0] = 'changed';
    expect(ingredientNameTokens('Pommes de terre')).toEqual(['pomme', 'de', 'terre']);
  });
});
