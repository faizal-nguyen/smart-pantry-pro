import { stockClaimRewriteInstruction, unsupportedStockClaims } from '../stockClaimGuard';

const stock = (names: string[], complete = true) => [{ tool: 'read_inventory', result: { complete, items: names.map(product_name => ({ product_name, quantity: 1, expired: false })) } }];
const PANTRY = stock(['Œufs', 'Lait demi-écrémé', 'Farine de blé', 'Beurre doux', "Huile d'olive", 'Citrons']);
// The reply of the exploratory bench, fix3c-explore-2, bruit.02 (2026-12-08).
const CUSTARD = 'Une crème aux œufs est le meilleur dessert avec ton stock : elle utilise tes œufs et ton lait, sans achat.\n\n'
  + 'Mélange 2 œufs avec 300 ml de lait et 40 g de sucre, si tu en as.';

describe('« sans achat » only when the stock covers the recipe (angles morts 2026-12-08, bruit.02)', () => {
  test('a claim next to sugar the stock lacks is withdrawn, « si tu en as » or not', () => {
    expect(unsupportedStockClaims(CUSTARD, PANTRY)).toEqual(['sans achat']);
    expect(unsupportedStockClaims('Un pad thaï : tu as le reste. Il faut 1 c. à soupe de sucre.', PANTRY)).toEqual(['tu as le reste']);
  });

  test('a claim with a basic the complete stock lacks is withdrawn, even without saying so', () => {
    expect(unsupportedStockClaims('Des crêpes sucrées, sans achat : 250 g de farine, 3 œufs, 50 g de sucre.', PANTRY)).toEqual(['sans achat']);
  });

  test.each([
    ['the stock holds every basic used', 'Des crêpes, sans achat : farine, œufs, lait et un peu de beurre.', PANTRY],
    ['the basic is ruled out', 'Des crêpes au citron sans sucre, sans achat.', PANTRY],
    ['the stock read is partial', 'Des crêpes sucrées, sans achat : 50 g de sucre.', stock(['Farine'], false)],
    ['the reply claims nothing', 'Des crêpes : 50 g de sucre, si tu en as.', PANTRY],
    ['the need is about another dish', 'Le poulet au citron, sans achat. Le gratin, lui, demande de la crème fraîche à acheter.', PANTRY],
    ['no stock was read', 'Tu as tout ce qu’il faut. Il te manque juste le chocolat, à acheter.', []],
    ['« crème » names the dish, not cream', 'Une crème aux œufs, sans achat : œufs et lait.', stock(['Œufs', 'Lait'])],
  ])('nothing is withdrawn when %s', (_, message, executed) => {
    expect(unsupportedStockClaims(message, executed)).toEqual([]);
  });

  test('the rewrite keeps the dish and names the missing ingredient once', () => {
    expect(stockClaimRewriteInstruction(['sans achat'])).toMatch(/Retire de cette réponse l’affirmation « sans achat »[\s\S]*« si tu en as »[\s\S]*Garde tout le reste/);
  });
});
