import { describe, expect, test } from '@jest/globals';
import { adviceTurn, isAdviceQuestion } from '../adviceIntent';

describe('advice and know-how questions go to the advice role (owner decision, 2026-12-09)', () => {
  test.each([
    'Prendre du kéfir ou lait ribot au petit déj ? C’est bien ?',
    'Prendre du kéfir ou du lait ribot au petit-déjeuner ? C’est bien ?',
    'Bienfait pour la santé ?',
    'Pour saisir un steak, huile ou beurre ?',
    'Pourquoi ma béchamel fait des grumeaux ?',
    'Comment on réussit une pâte brisée qui ne rétrécit pas ?',
    'Quelle est la différence entre bicarbonate et levure chimique ?',
    'Vaut-il mieux saler les pâtes avant ou après l’ébullition ?',
    'Combien de temps se garde un poulet rôti au frigo ?',
    'Tu as une astuce pour éplucher l’ail vite ?',
  ])('« %s » is an advice question', transcript => {
    expect(isAdviceQuestion(transcript)).toBe(true);
  });

  test.each([
    'Qu’est-ce qu’on mange ce soir ?',
    'Une idée de plat végétarien ou de poisson ?',
    'Ajoute du kéfir à ma liste de courses',
    'Non, plutôt 3',
    'Mets le dahl au menu samedi, on sera six',
    'Pâtes ou riz ce soir ?',
    'Laquelle je mets au menu jeudi ?',
    'Combien de calories dans une part de dahl ?',
    'Il me faut quelque chose pour mercredi midi et soir',
    'J’ai cuisiné le curry hier',
    'Retiens que je n’aime pas la coriandre',
    'Bonjour',
    'Comment je fais mon dahl de lentilles corail ?',
    'Dis-moi où je range le beurre ?',
  ])('« %s » is not', transcript => {
    expect(isAdviceQuestion(transcript)).toBe(false);
  });

  test('a short follow-up of an advice question stays advice (« en général je mettais du yaourt nature »)', () => {
    const before = 'Si je veux faire mariner du poulet avec des épices indiennes, je le fais mariner d’abord dans le lait ribot puis après les épices ?';
    expect(isAdviceQuestion(before)).toBe(true);
    expect(adviceTurn('Parce qu’en général je mettais du yaourt nature', before)).toBe(true);
    expect(adviceTurn('Bienfait pour la santé ?', '')).toBe(true);
  });

  test('a follow-up that orders something, or a long new request, is not advice', () => {
    const asked = 'Kéfir ou lait ribot au petit-déj ?';
    expect(adviceTurn('Ajoute du kéfir à ma liste', asked)).toBe(false);
    expect(adviceTurn('Ok, et qu’est-ce qu’on mange ce soir avec ce qu’il y a dans mon frigo, sachant qu’on est trois et qu’on a peu de temps ?', asked)).toBe(false);
    expect(adviceTurn('Parce qu’en général je mettais du yaourt nature', 'Ajoute du lait à ma liste')).toBe(false);
  });
});

describe('a joined photo line does not decide the role (2026-12-09)', () => {
  const pilons = 'Combien de minutes et quelle température au air fryer pour une cuisson parfaite ?\n\n📷 Ma photo montre : des pilons de poulet crus marinés au tandoori, sur un plat, prêts pour le repas.';
  test.each(['Combien de minutes pour cuire des pilons au air fryer ?', 'À quelle température je saisis un magret ?'])('« %s » is a cooking question', question => {
    expect(isAdviceQuestion(question)).toBe(true);
  });
  test('the question decides, not the words of the photo description (« plat », « repas »)', () => {
    expect(isAdviceQuestion(pilons)).toBe(true);
    expect(isAdviceQuestion('Mets-le au menu samedi\n\n📷 Ma photo montre : un gratin doré.')).toBe(false);
  });
  test('a short follow-up still counts with a photo line', () => {
    expect(adviceTurn('Et à 180 °C ?\n\n📷 Ma photo montre : des pilons bien dorés dans un air fryer, prêts pour le dîner.', pilons)).toBe(true);
  });
});
