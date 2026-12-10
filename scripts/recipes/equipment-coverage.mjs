#!/usr/bin/env node
/**
 * Couverture du matériel des recettes (PRP V11-08, E0 et E2) : combien de recettes ont un matériel
 * inconnu (`null`), aucun appareil particulier (`[]`) ou une liste, par origine.
 *
 * Lecture seule. Le script ne sort que des totaux et les termes de matériel rencontrés, jamais le nom
 * ni le contenu d'une recette.
 *
 *   node scripts/recipes/equipment-coverage.mjs --repo
 *     les données du dépôt : les 53 classiques et les recettes des seeds.
 *   node scripts/recipes/equipment-coverage.mjs --env /chemin/vers/.env
 *     la base du projet : recettes (personnelles et publiques, par plateforme), catalogue et recettes
 *     enregistrées. La clé de service est lue dans le fichier, jamais affichée.
 */
import { readFile, readdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { equipmentCoverage } from '@smart/shared';

const { values } = parseArgs({ options: { env: { type: 'string' }, repo: { type: 'boolean', default: false } } });
if (!values.repo && !values.env) throw Error('Indique --repo ou --env <fichier>.');

function report(origin, list) {
  const coverage = equipmentCoverage(list);
  const share = n => (coverage.total ? `${Math.round((n / coverage.total) * 100)} %` : '—');
  return {
    origine: origin,
    recettes: coverage.total,
    inconnu: `${coverage.unknown} (${share(coverage.unknown)})`,
    aucun_appareil: `${coverage.none} (${share(coverage.none)})`,
    liste: `${coverage.listed} (${share(coverage.listed)})`,
    termes: coverage.terms.map(({ term, id, count }) => `${term}${id ? ` → ${id}` : ' → inconnu du référentiel'} × ${count}`),
  };
}

async function repoData() {
  const classics = JSON.parse(await readFile('data/recipes/classics-approved-2026-11-09.json', 'utf8')).recipes;
  const seeds = [];
  for (const file of (await readdir('supabase/seeds')).filter(name => name.endsWith('.sql')).sort()) {
    const sql = await readFile(`supabase/seeds/${file}`, 'utf8');
    // Les seeds n'écrivent jamais required_equipment : chaque recette insérée a un matériel inconnu.
    const inserts = sql.match(/INSERT INTO public\.recipes \(([^)]*)\)/g) ?? [];
    for (const insert of inserts) seeds.push(insert.includes('required_equipment') ? undefined : null);
  }
  return [
    report('Classiques (data/recipes, 53 recettes maison)', classics.map(recipe => recipe.required_equipment ?? null)),
    report('Seeds (supabase/seeds)', seeds),
  ];
}

async function databaseData(envFile) {
  const [{ default: dotenv }, { createClient }] = await Promise.all([import('dotenv'), import('@supabase/supabase-js')]);
  const env = dotenv.parse(await readFile(envFile));
  const url = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
  if (new URL(url).hostname !== 'jwoxacnflphclslpqfzs.supabase.co') throw Error('Projet inattendu.');
  const key = env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_KEY;
  if (!key) throw Error('Clé de service absente du fichier.');
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(30000) }) },
  });
  async function all(table, columns) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await client.from(table).select(columns).order('id').range(from, from + 999);
      if (error) throw Error(`${table} : ${error.message}`);
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  }
  const recipes = await all('recipes', 'id,required_equipment,is_public,source_platform');
  const catalog = await all('recipes_catalog', 'id,required_equipment');
  const saved = await all('user_recipes', 'id,is_from_catalog,catalog_recipe:recipes_catalog(required_equipment)');
  const platforms = [...new Set(recipes.map(row => row.source_platform ?? 'non renseignée'))].sort();
  return [
    report('Recettes personnelles (recipes, privées)', recipes.filter(row => !row.is_public).map(row => row.required_equipment)),
    report('Recettes publiques (recipes)', recipes.filter(row => row.is_public).map(row => row.required_equipment)),
    ...platforms.map(platform => report(`  dont plateforme « ${platform} »`,
      recipes.filter(row => (row.source_platform ?? 'non renseignée') === platform).map(row => row.required_equipment))),
    report('Catalogue (recipes_catalog)', catalog.map(row => row.required_equipment)),
    // Comme mapLibraryRecipe : une recette enregistrée hérite du matériel de sa recette du catalogue, sinon il est inconnu.
    report('Recettes enregistrées (user_recipes)', saved.map(row => (row.is_from_catalog ? row.catalog_recipe?.required_equipment ?? null : null))),
  ];
}

const result = values.repo ? await repoData() : await databaseData(values.env);
console.log(JSON.stringify({ source: values.repo ? 'dépôt' : 'base du projet (lecture seule)', mesures: result }, null, 2));
