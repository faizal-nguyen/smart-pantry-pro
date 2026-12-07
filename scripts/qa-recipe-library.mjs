// npm run test:v10:ui, then RECIPE_LIBRARY_PORT=5174 node scripts/qa-recipe-library.mjs.
// V11-03 E1: the library on the server read, on synthetic data only; this never signs in or calls a provider.
// Captures in output/recipe-library/ (not committed), in light and dark, at 320, 375, 440 and 1024 px.
import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const port = process.env.RECIPE_LIBRARY_PORT ?? '5174';
const base = `http://127.0.0.1:${port}/scripts/fixtures/v10/index.html`;
// fileURLToPath, not URL.pathname: the repository path contains a space.
const output = fileURLToPath(new URL('../output/recipe-library/', import.meta.url));
const WIDTHS = [320, 375, 440, 1024];
await mkdir(output, { recursive: true });

const address = (route, states = {}) => {
  const url = new URL(base);
  url.searchParams.set('route', route);
  for (const [key, value] of Object.entries(states)) url.searchParams.set(key, value);
  return url.href;
};
const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext();
    await context.addInitScript(value => { try { localStorage.setItem('theme', value); } catch { /* Storage may be off. */ } }, theme);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(`${theme}: ${error.message}`));
    const library = page.getByRole('list', { name: 'Bibliothèque de recettes' });
    const search = page.getByRole('searchbox', { name: 'Rechercher parmi toutes les recettes' });
    const shoot = async (name, width, target = page.locator('.kitchen-library')) => {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${name} at ${width} px`).toBeLessThanOrEqual(width);
      await target.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${output}${name}-${theme}-${width}.png`, animations: 'disabled' });
    };

    // List and total.
    await page.goto(address('/kitchen/recipes?tab=library'), { waitUntil: 'networkidle' });
    await expect(library).toBeVisible();
    await expect(page.getByText(/^\d+ recettes?$/)).toBeVisible();
    for (const width of WIDTHS) await shoot('list', width);

    // Under three letters: the hint, the whole list.
    await search.fill('pa');
    await expect(page.getByText('Tape au moins 3 lettres pour chercher.')).toBeVisible();
    await expect(library).toBeVisible();
    for (const width of WIDTHS) await shoot('hint', width);

    // A search found by an ingredient only (the URL write is covered by routine-library.v10.test).
    await search.fill('farine');
    await expect(library.getByRole('heading', { name: 'Pain maison' })).toBeVisible();
    await expect(page.getByText(/^1 recette$/)).toBeVisible();
    for (const width of WIDTHS) await shoot('search', width);

    // No result, with the reset.
    await search.fill('zzzzzz');
    await expect(page.getByText('Aucune recette pour cette recherche.')).toBeVisible();
    for (const width of WIDTHS) await shoot('empty', width);
    await page.getByRole('button', { name: 'Retirer les filtres et la recherche' }).click();
    await expect(search).toHaveValue('');
    await expect(library).toBeVisible();

    // « Cuisiner avec » from the stock: the ingredient banner and its recipe.
    await page.goto(address('/pantry/inventory'), { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Cuisiner avec' }).first().click();
    await expect(page.getByText(/Avec l’ingrédient : /)).toBeVisible();
    await expect(library.getByRole('heading', { name: 'Pain maison' })).toBeVisible();
    for (const width of WIDTHS) await shoot('ingredient', width);

    // Failed read, with the retry.
    await page.goto(address('/kitchen/recipes?tab=library', { fail: 'library' }), { waitUntil: 'networkidle' });
    const alert = page.getByRole('alert').filter({ hasText: 'Tes recettes ne peuvent pas être lues.' });
    await expect(alert).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
    await expect(page.getByText(/^0 recettes?$/)).toHaveCount(0);
    for (const width of WIDTHS) await shoot('error', width, alert);

    // Rollback switch: the former screen comes back.
    await page.goto(address('/kitchen/recipes?tab=library', { fail: 'library-disabled' }), { waitUntil: 'networkidle' });
    await expect(page.getByText(/recettes? affichées?/)).toBeVisible();
    await shoot('legacy', 375);
    await context.close();
  }
  if (errors.length) throw new Error(`Page errors:\n${errors.join('\n')}`);
  console.log(`Library captures written to ${output}`);
} finally {
  await browser.close();
}
