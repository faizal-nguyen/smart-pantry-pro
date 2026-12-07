// npm run test:v10:ui, then RECIPE_LIBRARY_PORT=5174 node scripts/qa-recipe-library.mjs.
// V11-03 E1: the library on the server read, on synthetic data only; this never signs in or calls a provider.
// Captures in output/recipe-library/ (not committed), in light and dark, at 320, 375, 440 and 1024 px.
// V11-03 E2: the filters on `scene=library-facets` (sheet at both detents, chips, hidden notice, skeletons,
// column from 900 px), and the sheet with the keyboard only.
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
const facets = (route, states = {}) => address(route, { scene: 'library-facets', ...states });
const PHONE_WIDTHS = WIDTHS.filter(width => width < 900);

/** V11-03 E2: the filters, on fictional recipes with meal types, difficulties, proteins and unknown values. */
async function captureFilters(page, shoot, theme) {
  const sheet = page.getByRole('dialog', { name: 'Filtres' });
  const trigger = page.getByRole('button', { name: /^Filtres/ });

  // Applied filters: chips and hidden notice under 900 px, the column at 1024 px.
  await page.goto(facets('/kitchen/recipes?tab=library&time=30&meal=main'), { waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Retirer le filtre Jusqu’à 30 min' })).toBeVisible();
  await expect(page.getByText(/^\d+ recettes? masquées? : /)).toBeVisible();
  for (const width of WIDTHS) await shoot('filters', width);
  await expect(page.getByRole('complementary', { name: 'Filtres' })).toBeVisible();

  // The sheet, at its medium then large detent.
  await page.setViewportSize({ width: 375, height: 844 });
  await expect(trigger).toHaveAccessibleName('Filtres, 2 actifs');
  await trigger.click();
  await expect(sheet).toHaveAttribute('data-detent', 'medium');
  for (const width of PHONE_WIDTHS) await shoot('sheet-medium', width, sheet);
  await sheet.locator('.sheet-grabber').click();
  await expect(sheet).toHaveAttribute('data-detent', 'large');
  await sheet.getByRole('button', { name: 'Végétarien' }).click();
  const show = sheet.getByRole('button', { name: /^Voir \d+ recettes?$/ });
  await expect(show).toBeVisible();
  for (const width of PHONE_WIDTHS) await shoot('sheet-large', width, sheet);
  await show.click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('button', { name: 'Retirer le filtre Végétarien' })).toBeVisible();

  // « Les afficher »: the incomplete recipes come back, one marked « à vérifier » for the diet.
  await page.getByRole('button', { name: 'Les afficher' }).click();
  await expect(page.getByRole('button', { name: 'Retirer le filtre Recettes incomplètes incluses' })).toBeVisible();
  await expect(page.getByText('Ingrédients à vérifier pour ce régime').first()).toBeVisible();
  for (const width of WIDTHS) await shoot('unknown', width);

  // No result: the chips stay, with « Tout retirer » and the import.
  await page.goto(facets('/kitchen/recipes?tab=library&protein=agneau'), { waitUntil: 'networkidle' });
  await expect(page.getByText('Aucune recette avec ces filtres.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retirer le filtre Agneau' })).toBeVisible();
  for (const width of WIDTHS) await shoot('filters-empty', width);

  // First load: the card skeletons.
  await page.goto(facets('/kitchen/recipes?tab=library', { hold: '1' }), { waitUntil: 'load' });
  await expect(page.getByText('Chargement des recettes…')).toBeAttached();
  for (const width of WIDTHS) await shoot('skeleton', width);

  if (theme === 'light') await checkSheetKeyboard(page, sheet, trigger);
}

/** The sheet with the keyboard: focus kept inside, the count announced, Escape back to the button. */
async function checkSheetKeyboard(page, sheet, trigger) {
  await page.goto(facets('/kitchen/recipes?tab=library&time=30'), { waitUntil: 'networkidle' });
  await page.setViewportSize({ width: 375, height: 844 });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(sheet).toBeVisible();
  const order = [];
  for (let step = 0; step < 30; step += 1) {
    await page.keyboard.press('Tab');
    const focused = await sheet.evaluate(node => node.contains(document.activeElement)
      && (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim().slice(0, 30)));
    expect(focused, `Tab ${step + 1} left the sheet`).toBeTruthy();
    order.push(focused);
  }
  // A choice made with the keyboard: its count is announced, then Escape applies nothing.
  await sheet.getByRole('button', { name: '20 min' }).focus();
  await page.keyboard.press('Space');
  await expect(sheet.getByRole('button', { name: '20 min' })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.getByRole('status')).toHaveText(/^\d+ recettes? avec ces filtres$/);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAccessibleName('Filtres, 1 actif');
  console.log(`Sheet tab order: ${order.slice(0, 26).join(' → ')}`);
}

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
    await page.getByRole('button', { name: 'Retirer la recherche' }).click();
    await expect(search).toHaveValue('');
    await expect(library).toBeVisible();

    // « Cuisiner avec » from the stock: the ingredient banner and its recipe.
    await page.goto(address('/pantry/inventory'), { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Cuisiner avec' }).first().click();
    await expect(page.getByRole('button', { name: /^Retirer le filtre Ingrédient : / })).toBeVisible();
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

    await captureFilters(page, shoot, theme);
    await context.close();
  }
  if (errors.length) throw new Error(`Page errors:\n${errors.join('\n')}`);
  console.log(`Library captures written to ${output}`);
} finally {
  await browser.close();
}
