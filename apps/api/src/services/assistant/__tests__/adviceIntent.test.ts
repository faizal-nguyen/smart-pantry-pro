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

describe('a cooking time at an appliance and a dish that went wrong go to the advice role (iPhone, 2026-12-10)', () => {
  const ninja = 'Combien de temps au Ninja ?\n\n📷 Ma photo montre : Plusieurs bols et sachets contiennent des morceaux de poulet crus, certains marinés dans des sauces rouges, brunes ou vertes aux herbes. La cuisson n’a pas commencé.';
  const dry = 'Hier j’ai suivi tes recommandation pour le poulet et je l’ai trouvé un peu sec et pas juicy pour les pilons de poulet je sais pas si tu t’en souviens ?';
  test.each([
    ninja,
    'Combien de minutes au four pour des pilons ?',
    'Combien de temps à l’air fryer ?',
    dry,
    'J’ai cuisiné le curry hier, il était fade',
    'Mon gâteau est sorti tout sec, pourquoi ?',
    'Les frites sont restées molles',
    'J’ai raté ma mayonnaise',
  ])('« %s » is an advice question', transcript => {
    expect(isAdviceQuestion(transcript)).toBe(true);
  });
  test.each([
    'Combien de temps il me reste avant la date du lait ?',
    'J’ai cuisiné le curry hier',
    'Le poulet était trop sec, retire-le de mon menu',
    'Ajoute des tomates séchées à ma liste',
  ])('« %s » is not', transcript => {
    expect(isAdviceQuestion(transcript)).toBe(false);
  });
  test('the reproach that follows the dry pilons stays advice (« T’es chef… »)', () => {
    expect(adviceTurn('T’es chef, j’attends pas à ce que je rate tu dois être le best of the best', dry)).toBe(true);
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
