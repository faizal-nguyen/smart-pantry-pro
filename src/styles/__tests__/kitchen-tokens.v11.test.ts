// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readFileSync } = require('node:fs') as typeof import('node:fs');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { join } = require('node:path') as typeof import('node:path');

/**
 * Thème sombre 2026-12-11 : les couleurs de la nouvelle interface sont des variables (canaux RVB) posées dans
 * src/index.css, claires dans `:root`, sombres dans `html.dark`. Ce test lit ces blocs et vérifie les
 * contrastes des paires que les écrans emploient (texte sur fond), dans les deux thèmes.
 */
const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');

type Rgb = readonly [number, number, number];

function tokens(selector: string): Record<string, Rgb> {
  const blocks = css.split(`\n${selector} {\n`).slice(1).map(rest => rest.slice(0, rest.indexOf('\n}')));
  const block = blocks.find(body => body.includes('--k-page'));
  if (!block) throw new Error(`Pas de bloc ${selector} avec --k-page dans src/index.css`);
  const found: Record<string, Rgb> = {};
  for (const [, name, r, g, b] of block.matchAll(/--k-([a-z0-9-]+):\s*(\d+) (\d+) (\d+);/g)) {
    found[name] = [Number(r), Number(g), Number(b)];
  }
  return found;
}

function luminance([r, g, b]: Rgb): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const light = tokens(':root');
const dark = tokens('html.dark');
/** Les surfaces imbriquées du sombre (index.css) : un champ dans une carte, une carte dans un champ. */
const NESTED_DARK: Rgb[] = [[44, 44, 46], [58, 58, 60]];
const PASTELS = ['peach', 'sky', 'mint', 'lilac', 'lemon', 'rose', 'amber'] as const;

test('les deux thèmes définissent les mêmes rôles', () => {
  expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort());
});

test('chaque couleur de tailwind.config.ts pointe vers une variable définie dans les deux thèmes', () => {
  const config = readFileSync(join(process.cwd(), 'tailwind.config.ts'), 'utf8');
  const used = [...new Set([...config.matchAll(/var\(--k-([a-z0-9-]+)\)/g)].map(([, name]) => name))];
  expect(used.length).toBeGreaterThan(20);
  // La transparence des filets est une valeur seule, pas une couleur : elle est lue à part.
  const alpha = (selector: string) => new RegExp(`\\n${selector.replace(/[.()]/g, '\\$&')} \\{[^}]*--k-line-alpha: [0-9.]+;`).test(css);
  for (const name of used) {
    if (name === 'line-alpha') {
      expect(alpha(':root') && alpha('html.dark')).toBe(true);
      continue;
    }
    expect([name, Boolean(light[name]), Boolean(dark[name])]).toEqual([name, true, true]);
  }
});

describe.each([['clair', light, [] as Rgb[]], ['sombre', dark, NESTED_DARK]] as const)('thème %s', (_name, k, nested) => {
  const surfaces = [k.page, k.elevated, k.canvas, ...nested];

  test('le texte, même secondaire, se lit sur chaque surface (4,5:1 au moins)', () => {
    for (const surface of surfaces) {
      for (const ink of [k.ink, k['ink-2'], k['ink-3']]) expect(contrast(ink, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('chaque pastel garde son encre lisible (4,5:1 au moins)', () => {
    for (const pastel of PASTELS) expect(contrast(k[`${pastel}-ink`], k[pastel])).toBeGreaterThanOrEqual(4.5);
  });

  test('les boutons pleins se lisent : couleur de page sur encre, blanc sur le rouge de suppression', () => {
    expect(contrast(k.page, k.ink)).toBeGreaterThanOrEqual(7);
    expect(contrast(WHITE, k.danger)).toBeGreaterThanOrEqual(4.5);
  });

  test('le curseur d’un contrôle segmenté se lit sous l’encre', () => {
    expect(contrast(k.ink, k.thumb)).toBeGreaterThanOrEqual(4.5);
  });
});

test('en sombre, la coche posée sur le vert (couleur de page) se voit : 3:1 au moins pour une icône', () => {
  expect(contrast(dark.page, dark.fresh)).toBeGreaterThanOrEqual(3);
});
