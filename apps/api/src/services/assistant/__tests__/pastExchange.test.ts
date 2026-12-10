import { describe, expect, test } from '@jest/globals';
import { findPastExchanges, pastExchangeAsked, pastExchangeQueries, pastExchangesContext, type PastMatch } from '../pastExchange';

// iPhone 2026-12-10: « Oui, je m'en souviens » about advice the assistant never gave for those pilons.
const DRY = 'Hier j’ai suivi tes recommandation pour le poulet et je l’ai trouvé un peu sec et pas juicy pour les pilons de poulet je sais pas si tu t’en souviens ?';
const YESTERDAY: PastMatch = { conversation_id: 'conv-hier', message_id: 'm1', role: 'assistant', created_at: '2026-12-09T20:22:00Z',
  snippet: 'Pour des pilons marinés, règle le Ninja sur Roast à 190 °C pendant 25 à 30 minutes, en les retournant à mi-cuisson.' };
const TODAY: PastMatch = { conversation_id: 'conv-today', message_id: 'm2', role: 'assistant', created_at: '2026-12-10T11:11:00Z',
  snippet: 'Pour des morceaux de poulet marinés au Ninja, compte 18 à 22 min à 190 °C.' };

describe('a message that refers to an earlier exchange (2026-12-10)', () => {
  test.each([
    DRY,
    'Tu te souviens de la marinade de la dernière fois ?',
    'La dernière fois tu m’avais conseillé 200 °C, c’était trop',
    'Hier j’ai testé ta recette de dahl',
  ])('« %s » asks for the past', transcript => {
    expect(pastExchangeAsked(transcript)).toBe(true);
  });

  test.each([
    'J’ai acheté du lait hier, ajoute-le au stock',
    'Tes conseils pour réussir un risotto ?',
    'Tu as dit 180 °C, c’est pas trop ?',
    'Combien de temps au Ninja ?',
  ])('« %s » does not', transcript => {
    expect(pastExchangeAsked(transcript)).toBe(false);
  });

  test('the search looks for what it was about, in the singular', () => {
    expect(pastExchangeQueries(DRY)).toEqual(['poulet', 'pilon']);
  });
});

describe('what the model receives', () => {
  test('the other conversations only, oldest first, with their day', async () => {
    const queries: string[] = [];
    const past = await findPastExchanges(DRY, 'conv-today', async query => {
      queries.push(query);
      return { matches: query === 'pilon' ? [YESTERDAY] : [TODAY, YESTERDAY], historyKept: true };
    });

    expect(queries).toEqual(['poulet', 'pilon']);
    expect(past?.found).toEqual([YESTERDAY]);
    const context = pastExchangesContext(past!);
    expect(context).toContain('mercredi 9 décembre, toi : « Pour des pilons marinés, règle le Ninja sur Roast à 190 °C pendant 25 à 30 minutes');
    expect(context).not.toContain('18 à 22 min');
  });

  test('nothing found is said, so the model does not invent a memory', async () => {
    const past = await findPastExchanges(DRY, 'conv-today', async () => ({ matches: [TODAY], historyKept: true }));

    expect(pastExchangesContext(past!)).toBe('ÉCHANGES PASSÉS\nLa personne parle d’un échange passé. Le serveur a cherché « poulet », « pilon » dans vos autres conversations et n’a rien trouvé.');
  });

  test('a history that is not kept is said too', async () => {
    const past = await findPastExchanges(DRY, undefined, async () => ({ matches: [], historyKept: false }));

    expect(pastExchangesContext(past!)).toContain('l’historique de ses conversations n’est pas conservé');
  });
});
