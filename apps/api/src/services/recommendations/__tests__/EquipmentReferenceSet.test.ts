import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { equipmentById, equipmentFromTerm } from '@smart/shared';

// PRP V11-08 E0 et E2 : le jeu de référence du matériel indispensable reste cohérent avec le dépôt.
interface ReferenceRecipe {
  ref: string;
  origin: 'seed' | 'classics';
  file?: string;
  selection_id?: number;
  name: string;
  expected: string[];
  helpful: string[][];
  cases: string[];
  note: string;
}

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const set = JSON.parse(read('data/recipes/equipment-reference-set.json')) as { rules: string[]; recipes: ReferenceRecipe[] };
const classics = JSON.parse(read('data/recipes/classics-approved-2026-11-09.json')).recipes as
  { selection_id: number; name: string; required_equipment: string[] | null }[];
const sqlLiteral = (text: string) => `'${text.replace(/'/g, "''")}'`;

test('vingt recettes distinctes, chacune présente dans les données du dépôt', () => {
  expect(set.recipes).toHaveLength(20);
  expect(new Set(set.recipes.map(recipe => recipe.ref)).size).toBe(20);
  expect(new Set(set.recipes.map(recipe => recipe.name)).size).toBe(20);
  for (const recipe of set.recipes) {
    if (recipe.origin === 'classics') {
      expect(classics.find(item => item.selection_id === recipe.selection_id)?.name).toBe(recipe.name);
    } else {
      const sql = read(recipe.file!);
      expect(sql.includes(`v_user_id,\n    ${sqlLiteral(recipe.name)},`)).toBe(true);
    }
    expect(recipe.note.length).toBeGreaterThan(10);
  }
});

test('le matériel attendu ne cite que des appareils du référentiel, jamais un ustensile de base', () => {
  for (const recipe of set.recipes) {
    for (const id of recipe.expected) {
      expect(equipmentById(id)).toBeDefined();
      expect(equipmentById(id)?.base).toBeFalsy();
    }
    for (const group of recipe.helpful) for (const id of group) expect(equipmentById(id)).toBeDefined();
    expect(new Set(recipe.expected).size).toBe(recipe.expected.length);
  }
});

test('le jeu couvre les cas demandés par la spec : alternatives, mentions facultatives, appareils implicites et pièges', () => {
  const count = (tag: string) => set.recipes.filter(recipe => recipe.cases.includes(tag)).length;
  expect(count('explicite')).toBeGreaterThanOrEqual(10);
  expect(count('alternative')).toBeGreaterThanOrEqual(5);
  expect(count('implicite')).toBeGreaterThanOrEqual(4);
  expect(count('facultatif')).toBeGreaterThanOrEqual(1);
  for (const trap of ['piege-temperature', 'piege-vapeur', 'piege-cocotte', 'piege-homonyme', 'bases-seulement']) {
    expect(count(trap)).toBeGreaterThanOrEqual(1);
  }
  // Un jeu utile contient aussi des recettes sans aucun appareil indispensable.
  expect(set.recipes.filter(recipe => !recipe.expected.length).length).toBeGreaterThanOrEqual(5);
});

test('point de départ : la liste déclarée des classiques ne s’écarte de l’attendu que pour la mousse au chocolat', () => {
  const gaps = set.recipes.filter(recipe => recipe.origin === 'classics').flatMap(recipe => {
    const declared = classics.find(item => item.selection_id === recipe.selection_id)!.required_equipment ?? [];
    const ids = declared.map(term => equipmentFromTerm(term)).filter((id): id is string => !!id && !equipmentById(id)?.base);
    const extra = ids.filter(id => !recipe.expected.includes(id));
    const missing = recipe.expected.filter(id => !ids.includes(id));
    return extra.length || missing.length ? [{ ref: recipe.ref, extra, missing }] : [];
  });
  expect(gaps).toEqual([{ ref: 'ref-20', extra: ['hand_mixer'], missing: [] }]);
});
