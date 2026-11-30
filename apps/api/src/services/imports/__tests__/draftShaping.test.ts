import { ImportedRecipeDraftSchema } from '@smart/shared';
import { computeConfidence, shapeDraft, withConfidence, type DraftContext } from '../draftShaping.js';

/** A recipe page photographed by the user: no address, no author, no thumbnail. */
const scan: DraftContext = { platform: 'manual', extractionMethod: 'screenshot_ocr', metadata: {} };

const parse = (input: unknown, context: DraftContext = scan, fallbackTitle?: string) =>
  ImportedRecipeDraftSchema.parse(shapeDraft(input, context, fallbackTitle));

describe('shapeDraft', () => {
  it('keeps named ingredients only, never a negative quantity, and bounds the text', () => {
    const draft = parse({
      title: 'Gratin',
      ingredients: [
        { name: '  pommes de terre ', quantity: 1, unit: ' kg ' },
        { name: 'crème', quantity: -2, unit: 'cl', notes: ' épaisse ' },
        { name: '', quantity: 3 },
        null,
        'sel',
        { name: 'x'.repeat(250), unit: 'u'.repeat(80) },
      ],
      instructions: [],
    });
    expect(draft.ingredients).toEqual([
      { name: 'pommes de terre', quantity: 1, unit: 'kg' },
      { name: 'crème', quantity: 0, unit: 'cl', notes: 'épaisse' },
      { name: 'x'.repeat(200), unit: 'u'.repeat(50) },
    ]);
  });

  it('numbers the steps, accepts plain strings and drops empty ones', () => {
    const draft = parse({
      title: 'Gratin',
      ingredients: [],
      instructions: ['Éplucher', { description: '  ' }, { step: 7, description: 'Cuire', durationSeconds: 1800.4 }, { step: 0, description: 'Servir' }],
    });
    expect(draft.instructions).toEqual([
      { step: 1, description: 'Éplucher' },
      { step: 7, description: 'Cuire', durationSeconds: 1800 },
      { step: 4, description: 'Servir' },
    ]);
  });

  it('takes the title from the page, then the source, then the fallback given', () => {
    expect(parse({ title: ' Tarte ', ingredients: [], instructions: [] }).title).toBe('Tarte');
    expect(parse({ ingredients: [], instructions: [] }, { ...scan, metadata: { title: 'Reel #tarte' } }).title).toBe('Reel #tarte');
    expect(parse({ title: '', ingredients: [], instructions: [] }).title).toBe('Recette importee');
    expect(parse({ title: '', ingredients: [], instructions: [] }, scan, 'Recette lue sur une photo').title).toBe('Recette lue sur une photo');
  });

  it('bounds times and servings to what the schema accepts', () => {
    const draft = parse({ title: 'Pain', ingredients: [], instructions: [], prepTimeMinutes: 20.6, cookTimeMinutes: 3000, servings: 80, restTimeMinutes: -5 });
    expect(draft).toMatchObject({ prepTimeMinutes: 21, cookTimeMinutes: 1440, servings: 50 });
    expect(draft.restTimeMinutes).toBeUndefined();
  });

  it('records a scanned page as a manual source read from a picture, without any address', () => {
    const draft = parse({ title: 'Tarte', ingredients: [{ name: 'farine' }], instructions: ['Pétrir'], tags: ['dessert', 3, ' '] });
    expect(draft.source).toMatchObject({ platform: 'manual', extractionMethod: 'screenshot_ocr' });
    expect(draft.source.sourceUrl).toBeUndefined();
    expect(draft.imageUrl).toBeUndefined();
    expect(draft.tags).toEqual(['dessert']);
  });

  it('reads nothing from an answer that is not an object', () => {
    expect(parse('not json at all')).toMatchObject({ title: 'Recette importee', ingredients: [], instructions: [], tags: [] });
  });
});

describe('confidence', () => {
  const full = parse({
    title: 'Tarte', ingredients: [{ name: 'farine', quantity: 250, unit: 'g' }, { name: 'beurre', quantity: 125, unit: 'g' }, { name: 'sucre', quantity: 80, unit: 'g' }],
    instructions: ['Mélanger', 'Cuire'], prepTimeMinutes: 20, servings: 6,
  });

  it('scores a complete page high, without warnings', () => {
    const scored = withConfidence(full, 'screenshot_ocr');
    expect(scored.confidence).toBeGreaterThanOrEqual(0.85);
    expect(scored.extractionWarnings).toEqual([]);
  });

  it('caps what comes from metadata only, and says so', () => {
    const scored = withConfidence(full, 'metadata');
    expect(scored.confidence).toBe(0.6);
    expect(scored.extractionWarnings).toContain('Extraction basee sur metadonnees seulement');
  });

  it('warns about an empty reading', () => {
    expect(computeConfidence({ hasTitle: false, ingredientCount: 0, ingredientWithQuantityCount: 0, instructionCount: 0, hasImage: false,
      hasTimes: false, hasServings: false, hasOversizedIngredient: false, extractionMethod: 'screenshot_ocr' })).toEqual({
      confidence: 0, warnings: ['Titre manquant', 'Aucun ingredient detecte', 'Aucune etape detectee'],
    });
  });
});
