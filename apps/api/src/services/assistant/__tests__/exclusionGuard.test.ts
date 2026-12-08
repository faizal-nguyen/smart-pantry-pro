import { excludedMentions, exclusionFallback, exclusionRewriteInstruction, strictExclusionTerms } from '../exclusionGuard';

describe('allergies and excluded ingredients are strict (angles morts 2026-12-08)', () => {
  test('the strict terms are the allergies and the exclusions, never the avoided ingredients', () => {
    expect(strictExclusionTerms({ allergies: ['Arachides'], excludedIngredients: ['coriandre', 'Arachides', ' '], avoidedIngredients: ['piment'] } as never))
      .toEqual(['Arachides', 'coriandre']);
    expect(strictExclusionTerms(null)).toEqual([]);
    expect(strictExclusionTerms({ allergies: 'arachides' })).toEqual([]);
  });

  test.each([
    'Parsème de cacahuètes concassées, facultatives.',
    'Sers les cacahuètes à part pour ceux qui en veulent.',
    'Ajoute une cuillère de beurre de cacahuète à la sauce.',
    'Un filet d’huile d’arachide.',
  ])('« %s » names peanuts as something to use', text => {
    expect(excludedMentions(text, ['arachides'])).toEqual(['arachides']);
  });

  test.each([
    'Version sans cacahuètes : des graines de sésame grillées apportent le croquant.',
    'Remplace les cacahuètes par des graines de courge.',
    'À la place des cacahuètes, des pois chiches grillés.',
    'Pas d’arachide ici, c’est exclu de ton profil.',
    'Les cacahuètes sont exclues de ton profil, j’ai mis du sésame.',
  ])('« %s » only rules them out', text => {
    expect(excludedMentions(text, ['cacahuètes'])).toEqual([]);
  });

  test('a family excluded as such covers its members; a member does not exclude its family', () => {
    expect(excludedMentions('Quelques noix de cajou grillées.', ['fruits à coque'])).toEqual(['fruits à coque']);
    expect(excludedMentions('Des crevettes sautées à l’ail.', ['crustacés'])).toEqual(['crustacés']);
    expect(excludedMentions('Des amandes effilées.', ['noix'])).toEqual([]);
  });

  test('a name that contains the word without being it is not a mention', () => {
    expect(excludedMentions('Un curry au lait de coco.', ['lait'])).toEqual([]);
    expect(excludedMentions('Une pincée de noix de muscade.', ['fruits à coque'])).toEqual([]);
    expect(excludedMentions('Un verre de lait entier.', ['lait'])).toEqual(['lait']);
  });

  test('the rewrite asks to remove them everywhere; the fallback names them', () => {
    expect(exclusionRewriteInstruction(['arachides'])).toMatch(/sans arachides.*facultatif, à part/s);
    expect(exclusionFallback(['arachides'])).toContain('sans arachides');
  });

  test('a dish the person asked about may be said to contain the term; a use stays caught (blind spots 2026-12-08)', () => {
    const asked = { asked: ['cacahuètes'] };
    expect(excludedMentions('Oui, la sauce satay est à base de cacahuètes : évite-la.', ['cacahuètes'], asked)).toEqual([]);
    expect(excludedMentions('Le pesto peut contenir des traces de cacahuètes.', ['cacahuètes'], asked)).toEqual([]);
    expect(excludedMentions('Oui, la sauce satay est à base de cacahuètes : évite-la.', ['cacahuètes'])).toEqual(['cacahuètes']);
    expect(excludedMentions('Parsème de cacahuètes concassées.', ['cacahuètes'], asked)).toEqual(['cacahuètes']);
    expect(excludedMentions('Oui, la sauce satay contient généralement des cacahuètes, souvent sous forme de beurre de cacahuète. Avec ton allergie, évite-la.', ['cacahuètes'], asked)).toEqual([]);
    expect(excludedMentions('La satay contient des cacahuètes, et tu ajoutes du beurre de cacahuète à la fin.', ['cacahuètes'], asked)).toEqual(['cacahuètes']);
    expect(excludedMentions('Le pad thaï contient des cacahuètes ; ici, parsème de cacahuètes.', ['cacahuètes'], asked)).toEqual(['cacahuètes']);
  });

  test.each([
    'A pad thai without peanuts, with toasted sesame instead.',
    'A peanut-free pad thai.',
    'Skip the peanuts and use cashews... no, sesame.',
  ])('« %s » only rules peanuts out, in English too', text => {
    expect(excludedMentions(text, ['cacahuètes'])).toEqual([]);
  });
});
