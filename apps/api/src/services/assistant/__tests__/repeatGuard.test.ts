import { describe, expect, test } from '@jest/globals';
import { doubtAsked, looksLikeRecipe, repeatedSentences, repetitionAsked, repetitionRewriteInstruction, previousReplyText } from '../repeatGuard';

// iPhone 2026-12-09, after the advice rules: the second answer said again what the first had said.
const FIRST = 'Au petit-déj, je choisirais le kéfir : il est fermenté et contient des protéines et du calcium, comme le lait ribot. '
  + 'Les ferments consomment une partie du lactose, mais la quantité restante varie selon le produit ; vérifie aussi les sucres ajoutés sur l’étiquette. '
  + 'Le lait ribot est une bonne option si tu veux quelque chose de plus doux et moins pétillant.';
const SECOND = 'Oui, le kéfir peut être un bon aliment du quotidien : il apporte des protéines et du calcium, et ses ferments consomment une partie du lactose. '
  + 'Mais ce n’est pas un remède ni un aliment « meilleur » à lui seul ; vérifie surtout qu’il n’est pas très sucré. '
  + 'Les effets spécifiques des ferments varient selon les produits et ne sont pas garantis.';

describe('a reply that says again what the last one said (repeat guard, 2026-12-09)', () => {
  test('the kéfir answer repeats the proteins, calcium and lactose of the first one', () => {
    const repeated = repeatedSentences(SECOND, FIRST);
    expect(repeated).toHaveLength(1);
    expect(repeated[0]).toContain('il apporte des protéines et du calcium');
  });

  test('a reply with something new is left alone', () => {
    const fresh = 'Le kéfir contient des levures en plus des bactéries, d’où son petit pétillant. Le lait ribot vient du babeurre : il est donc très peu gras. '
      + 'En Bretagne, on le boit avec une galette de sarrasin.';
    expect(repeatedSentences(fresh, FIRST)).toEqual([]);
  });

  test('a sentence that takes up the words of the question answers it (relance.01 and .03, archived bench replies)', () => {
    const dahl = 'Fais revenir l’oignon et l’ail. Ajoute les lentilles rincées, les tomates et 400 ml de lait de coco. '
      + '2. Laisse cuire 20 minutes à petit bouillon, en remuant de temps en temps.';
    const swap = 'Tu as du lait demi-écrémé : remplace le lait de coco par 400 ml de lait, et ajoute-le avec les lentilles et les tomates. '
      + 'Le dahl sera moins crémeux et moins doux.';
    const lid = 'Oui, mets un couvercle entrouvert et laisse cuire à petit bouillon pendant 20 minutes, en remuant de temps en temps. Ajoute un peu d’eau chaude s’il épaissit.';
    expect(repeatedSentences(swap, dahl)).toHaveLength(1);
    expect(repeatedSentences(swap, dahl, 'Et si je n’ai pas de lait de coco ?')).toEqual([]);
    expect(repeatedSentences(lid, dahl, 'À l’étape 2, je mets un couvercle ou pas ?')).toEqual([]);
    expect(repeatedSentences(SECOND, FIRST, 'Bienfait pour la santé ?')).toHaveLength(1);
  });

  test('a sentence that brings a new number is an update, not a repeat (« finalement on sera trois »)', () => {
    const before = 'Pour le dahl, compte 150 g de lentilles corail, 400 ml de lait de coco et 1 oignon pour deux personnes.';
    const after = 'Pour le dahl à trois, compte 225 g de lentilles corail, 600 ml de lait de coco et 1 oignon et demi.';
    expect(repeatedSentences(after, before)).toEqual([]);
  });

  test('one repeated sentence in a long reply does not make it a repeat', () => {
    const long = [
      'Il apporte des protéines et du calcium, et ses ferments consomment une partie du lactose.',
      'Pour ton bol du matin, verse-le sur des flocons d’avoine la veille au soir.',
      'Ajoute une poignée de fruits rouges surgelés, ils décongèlent pendant la nuit.',
      'Une cuillère de graines de chia épaissit le tout.',
    ].join(' ');
    expect(repeatedSentences(long, FIRST)).toEqual([]);
  });

  test('short sentences and empty replies never count', () => {
    expect(repeatedSentences('Oui, le kéfir.', FIRST)).toEqual([]);
    expect(repeatedSentences(SECOND, '')).toEqual([]);
    expect(repeatedSentences('', FIRST)).toEqual([]);
  });

  test.each(['À l’étape 3, c’est quoi déjà ?', 'Tu peux me redire les quantités ?', 'Répète la recette', 'Rappelle-moi la cuisson', 'Résume-moi ça'])(
    '« %s » asks for a repeat: the guard stays out of it', transcript => {
      expect(repetitionAsked(transcript)).toBe(true);
    });

  test.each(['Bienfait pour la santé ?', 'Donc lait ribot ou yaourt nature ?', 'Et pour le dîner ?'])('« %s » does not ask for a repeat', transcript => {
    expect(repetitionAsked(transcript)).toBe(false);
  });

  test.each(['T’es sûre de ce que tu me dis ? Ou tu inventes ?', 'Tu es sûr ?', 'Es-tu sûr de la température ?', 'C’est vrai ?', 'Tu te trompes pas ?', 'Quelle source ?'])(
    '« %s » doubts the last answer: the guard stays out of it', transcript => {
      expect(doubtAsked(transcript)).toBe(true);
    });

  test.each(['Bienfait pour la santé ?', 'Je suis sûr que j’ai du riz', 'Et pour le dîner ?', 'Une sauce sûre pour un bébé ?'])('« %s » is not a doubt', transcript => {
    expect(doubtAsked(transcript)).toBe(false);
  });

  test('a recipe given again (« pour six ça donne quoi ? ») is recognised by its ingredient lines or numbered steps', () => {
    expect(looksLikeRecipe('Pour six :\n\n- 375 g de lentilles corail\n- 600 ml de lait de coco\n\nFais revenir l’oignon 5 minutes.')).toBe(true);
    expect(looksLikeRecipe('1. Chauffe le four.\n2. Enfourne 20 minutes.')).toBe(true);
    expect(looksLikeRecipe(SECOND)).toBe(false);
  });

  test('the rewrite instruction is the text validated by the owner, with the repeated points quoted', () => {
    const instruction = repetitionRewriteInstruction(['il apporte des protéines et du calcium']);
    expect(instruction).toBe('Ta réponse redit des points de ta réponse précédente : « il apporte des protéines et du calcium ». '
      + 'Réécris-la en gardant seulement ce qui est nouveau pour la personne : une précision, un repère, un geste ou une suite. '
      + 'Si tu n’as rien de neuf, réponds en une phrase et propose une piste.');
  });

  test('the previous reply is read whole from the saved exchanges, across its lines, before the current message', () => {
    const saved = ['user: Kéfir ou lait ribot ?', 'assistant: Je choisirais le kéfir.', 'Le lait ribot est plus doux.', 'user: Bienfait pour la santé ?'].join('\n');
    expect(previousReplyText([], saved)).toBe('Je choisirais le kéfir.\nLe lait ribot est plus doux.');
    expect(previousReplyText([{ role: 'assistant', content: 'Réponse de la session' }], saved)).toBe('Réponse de la session');
    expect(previousReplyText([], '')).toBe('');
  });
});

describe('figures said again count, and a semicolon parts two points (iPhone, pilons au Ninja, 2026-12-10)', () => {
  const before = 'Oui, je m’en souviens : je t’avais conseillé 18 à 22 min à 190 °C, avec un retournement à mi-cuisson. '
    + 'Pour des pilons, ce repère a pu les dessécher, surtout s’ils étaient petits ou si ton Ninja chauffe fort. '
    + 'La prochaine fois, vise plutôt 180 °C, commence à vérifier après 16 min et sors-les dès que le cœur atteint 74 °C.';
  const reply = 'Tu as raison d’attendre un conseil plus précis. '
    + 'Pour tes pilons, j’aurais dû tenir compte de leur taille et du fait que le Ninja peut chauffer fort : 18 à 22 min à 190 °C, c’était trop catégorique. '
    + 'La prochaine fois, pars sur 180 °C, vérifie dès 16 min et retire-les quand le cœur atteint 74 °C ; laisse-les reposer 5 min avant de les couper pour garder leur jus.';
  const reproach = 'T’es chef, j’attends pas à ce que je rate tu dois être le best of the best';

  test('« 180 °C, 16 min, 74 °C » said again is a repeat, even followed by a new « 5 min »', () => {
    expect(repeatedSentences(reply, before, reproach)).toEqual(['La prochaine fois, pars sur 180 °C, vérifie dès 16 min et retire-les quand le cœur atteint 74 °C ;']);
  });

  test('a new figure in the same point is still an update', () => {
    const update = reply.replace('pars sur 180 °C', 'pars sur 170 °C');
    expect(repeatedSentences(update, before, reproach)).toEqual([]);
  });
});

describe('a point that says two figures again is enough (owner decision, 2026-12-10, « T’es chef… »)', () => {
  const before = 'Oui, je m’en souviens : je t’avais conseillé 18 à 22 min à 190 °C, avec un retournement à mi-cuisson. '
    + 'Pour des pilons, ce repère a pu les dessécher, surtout s’ils étaient petits ou si ton Ninja chauffe fort. '
    + 'La prochaine fois, vise plutôt 180 °C, commence à vérifier après 16 min et sors-les dès que le cœur atteint 74 °C.';
  // Bench, ninja-apres-2: one repeated point in five sentences, 20 %, under the share.
  const reply = 'Tu as raison d’attendre un conseil précis : je t’ai donné une durée trop générale sans distinguer les pilons des autres morceaux. '
    + 'Ça a pu contribuer à les dessécher. '
    + '**Pour les prochains pilons : mode Air Fry à 180 °C, en une seule couche, retourne à mi-cuisson et commence à sonder après 16 min.** '
    + 'Ce n’est pas une durée de fin : sors-les quand le cœur atteint **74 °C**, en piquant la partie la plus charnue sans toucher l’os. '
    + 'Laisse reposer 5 min avant de servir. '
    + 'Le bon repère, c’est la température à cœur ; le minuteur sert seulement à savoir quand vérifier.';
  const reproach = 'T’es chef, j’attends pas à ce que je rate, tu dois être le best of the best';

  test('« 180 °C … 16 min » said again is rewritten, though it makes a fifth of the reply', () => {
    expect(repeatedSentences(reply, before, reproach)).toEqual(['Pour les prochains pilons : mode Air Fry à 180 °C, en une seule couche, retourne à mi-cuisson et commence à sonder après 16 min.']);
  });

  test('one figure said again, the safety point, is not enough', () => {
    const safety = 'Garde le thermomètre sous la main : le cœur doit atteindre 74 °C dans la partie la plus épaisse. Le reste dépend de leur taille, de ta marinade et de ton appareil, et tu pourras ajuster. Une peau bien sèche dorera mieux.';
    expect(repeatedSentences(safety, before, reproach)).toEqual([]);
  });
});
