import { cn } from '../utils';

// Refonte 2026-12-09 : une couleur text-* ne doit plus effacer une taille text-k*.
test('cn garde la taille de texte de la nouvelle interface à côté d’une couleur', () => {
  expect(cn('text-k16 font-semibold', 'text-ink-3')).toBe('text-k16 font-semibold text-ink-3');
  expect(cn('text-k20 text-ink', 'text-ink-3')).toBe('text-k20 text-ink-3');
});

test('deux tailles de la nouvelle interface se remplacent toujours', () => {
  expect(cn('text-k15', 'text-k13')).toBe('text-k13');
  expect(cn('text-sm', 'text-k16')).toBe('text-k16');
});
