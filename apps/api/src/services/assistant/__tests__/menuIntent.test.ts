import { RECIPE_ACTION } from '../VoiceAgentService';
import { MENU_STATE_CLAIM, MENU_CHANGE_CLAIM, affirmsMenuQuestion, answersMenuChoice, lastAssistantReply, menuAddedLine, menuChangeRequested, menuProposal, menuSlotLabel, messageBeforeLastReply } from '../menuIntent';

const TODAY = '2026-12-08'; // a Tuesday
const OFFER = 'Le Chicken Katsu Ramen est mon choix pour jeudi soir. Je le mets au menu de jeudi soir ?';
const asked = (transcript: string, lastReply = '', recipeAction = false) => menuChangeRequested({ transcript, lastReply, recipeAction, chosen: false });

describe('a menu change is an order, never a wish (angles morts 2026-12-08)', () => {
  test.each([
    'Pour jeudi soir, j’ai envie de ramen',
    'Je pense faire le poulet demain',
    'Qu’est-ce que je pourrais faire samedi ?',
    'Une idée pour ce soir ?',
  ])('« %s » changes nothing', transcript => {
    expect(asked(transcript)).toBe(false);
  });

  test.each([
    'Décale le poulet à demain soir',
    'Déplace le gratin de jeudi à vendredi',
    'Retire le gratin de jeudi du menu',
    'Inverse les repas de mercredi et jeudi',
  ])('« %s » asks to change the menu', transcript => {
    expect(asked(transcript)).toBe(true);
  });

  test('a planning command, already recognised as a recipe action, or a tapped choice is an order', () => {
    expect(asked('Mets le dahl au menu jeudi soir', '', true)).toBe(true);
    expect(menuChangeRequested({ transcript: 'Mets Chicken Katsu Ramen au menu jeudi soir', lastReply: '', recipeAction: false, chosen: true })).toBe(true);
  });

  test('a short yes answers our menu question, not any other one', () => {
    expect(affirmsMenuQuestion('Oui, vas-y', OFFER)).toBe(true);
    expect(affirmsMenuQuestion('ok', OFFER)).toBe(true);
    expect(affirmsMenuQuestion('Oui', 'Tu veux la recette détaillée ?')).toBe(false);
    expect(affirmsMenuQuestion('Oui mais plutôt une version végétarienne avec du tofu et des champignons, et pour quatre personnes cette fois', OFFER)).toBe(false);
    expect(affirmsMenuQuestion('Non merci', OFFER)).toBe(false);
  });

  test('the last reply comes from this session first, else from the saved history', () => {
    expect(lastAssistantReply([{ role: 'user', content: 'ramen' }, { role: 'assistant', content: OFFER }], 'assistant: ancien')).toBe(OFFER);
    expect(lastAssistantReply([], 'user: ramen\nassistant: Je le mets au menu ?\nuser: oui')).toBe('Je le mets au menu ?');
    expect(lastAssistantReply([], '')).toBe('');
  });
});

describe('the button that proposes the change', () => {
  test.each([
    ['2026-12-08', 'dinner', 'ce soir'],
    ['2026-12-08', 'lunch', 'ce midi'],
    ['2026-12-09', 'lunch', 'demain midi'],
    ['2026-12-10', 'dinner', 'jeudi soir'],
    ['2026-12-18', 'dinner', 'le 18 décembre soir'],
  ])('%s %s reads « %s »', (date, meal, label) => {
    expect(menuSlotLabel(date, meal, TODAY)).toBe(label);
  });

  test('an add becomes « Mettre au menu », with the exact call to run when tapped', () => {
    const args = { recipe_id: 'aaaaaaaa-0000-4000-8000-000000000010', date: '2026-12-10', meal_type: 'dinner' };
    const offer = menuProposal('add_recipe_to_meal_plan', args, 'Chicken Katsu Ramen', TODAY)!;
    expect(offer.choice).toEqual({ label: 'Mettre au menu jeudi soir', reply: 'Mets Chicken Katsu Ramen au menu jeudi soir', action: { tool: 'add_recipe_to_meal_plan', args } });
    expect(offer.note).toContain('« Mettre au menu jeudi soir »');
    expect(offer.fallback).toBe('Je te propose Chicken Katsu Ramen jeudi soir. Touche « Mettre au menu jeudi soir » si tu veux que je l’ajoute.');
  });

  test('a move becomes « Déplacer au menu »; a call without a slot proposes nothing', () => {
    const offer = menuProposal('move_meal_plan_entry', { entry_id: 'e', date: '2026-12-09', meal_type: 'dinner' }, 'Poulet rôti', TODAY)!;
    expect(offer.choice.label).toBe('Déplacer au menu demain soir');
    expect(offer.choice.reply).toBe('Déplace Poulet rôti au menu demain soir');
    expect(menuProposal('move_meal_plan_entry', { entry_id: 'e', date: '2026-12-09', meal_type: 'dinner' }, 'Poulet rôti', TODAY, { date: '2026-12-10', meal_type: 'dinner' })!.fallback)
      .toBe('Poulet rôti est prévu jeudi soir. Je te propose de le déplacer demain soir : touche « Déplacer au menu demain soir » si c’est bon pour toi.');
    expect(menuProposal('add_recipe_to_meal_plan', { recipe_id: 'r' }, 'Dahl', TODAY)).toBeNull();
    expect(menuProposal('cook_recipe', { recipe_id: 'r', date: TODAY, meal_type: 'dinner' }, 'Dahl', TODAY)).toBeNull();
  });

  test('a reply claiming the change is caught, a proposal is not', () => {
    expect(MENU_CHANGE_CLAIM.test('Je l’ai ajouté au menu de jeudi soir.')).toBe(true);
    expect(MENU_CHANGE_CLAIM.test('C’est planifié au menu pour jeudi.')).toBe(true);
    expect(MENU_CHANGE_CLAIM.test('J’ai décalé le poulet à demain.')).toBe(true);
    expect(MENU_CHANGE_CLAIM.test('Je te le mets au menu de jeudi soir ?')).toBe(false);
    expect(MENU_CHANGE_CLAIM.test('Le gratin est déjà prévu au menu demain.')).toBe(false);
  });
});

describe('a polite or misspelt planning order is an order (blind spots 2026-12-08, menu.04)', () => {
  test.each([
    'Tu peux mettre le curry de pois chiches au menu de jeudi soir ?',
    'Est-ce que tu peux me rajouter le dahl au menu samedi ?',
    'Rajoute le poulet au menu de demain',
    'Met le gratin au menu vendredi',
  ])('« %s »', transcript => {
    expect(RECIPE_ACTION.test(transcript)).toBe(true);
  });

  test.each(['Tu peux me donner une idée pour jeudi ?', 'Qu’est-ce que je mets dans un dahl ?'])('« %s » is not', transcript => {
    expect(RECIPE_ACTION.test(transcript)).toBe(false);
  });
});

describe('a recipe named in answer to our menu question is an order (iPhone 2026-12-09, Pad Thai)', () => {
  const ASKED = 'J’ai trouvé trois recettes de pad thaï. Laquelle veux-tu mettre au menu samedi soir pour six : Crispy Pad Thai, Wagamama Pad Thai ou Pad Thai Authentique (Hot Thai Kitchen) ?';
  test('the name of one answers it, and orders the menu change', () => {
    expect(answersMenuChoice('Crispy Pad Thai', ASKED)).toBe(true);
    expect(answersMenuChoice('Le Wagamama', ASKED)).toBe(true);
    expect(asked('Crispy Pad Thai', ASKED)).toBe(true);
  });
  test.each(['Non, aucune', 'Laquelle est la plus rapide ?', 'En fait, plutôt un curry ce soir, tu as une idée de recette avec mes légumes du frigo ?'])('« %s » does not', transcript => {
    expect(answersMenuChoice(transcript, ASKED)).toBe(false);
  });
  test('a question that is not about the menu is not answered by a name', () => {
    expect(answersMenuChoice('Crispy Pad Thai', 'Laquelle veux-tu cuisiner ce soir : Crispy Pad Thai ou Wagamama Pad Thai ?')).toBe(false);
  });
  test('the message our last reply answered comes from this session first, else from the saved history', () => {
    expect(messageBeforeLastReply([{ role: 'user', content: 'Mets Pad Thai au menu samedi soir, on sera six' }, { role: 'assistant', content: ASKED }], 'user: ancien')).toBe('Mets Pad Thai au menu samedi soir, on sera six');
    expect(messageBeforeLastReply([], 'user: Mets Pad Thai au menu, on sera six\nassistant: Laquelle ?')).toBe('Mets Pad Thai au menu, on sera six');
    expect(messageBeforeLastReply([], '')).toBe('');
  });
  test('the saved history may already end with the current message: it is not the order', () => {
    expect(messageBeforeLastReply([], 'user: Mets Pad Thai au menu, on sera six\nassistant: Laquelle ?\nlignes de la réponse\nuser: Crispy Pad Thai')).toBe('Mets Pad Thai au menu, on sera six');
  });
});

describe('a menu add the server ran says where and for how many (iPhone 2026-12-09: « 1 action exécutée. »)', () => {
  test('the meal, its slot and its servings', () => {
    expect(menuAddedLine({ recipe_name: 'Crispy Pad Thai', date: '2026-12-12', meal_type: 'dinner', servings: 6 }, TODAY)).toBe('Crispy Pad Thai est au menu samedi soir, pour 6 personnes.');
    expect(menuAddedLine({ recipe_name: 'Dahl', date: '2026-12-09', meal_type: 'lunch' }, TODAY)).toBe('Dahl est au menu demain midi.');
    expect(menuAddedLine({ recipe_name: '', date: '2026-12-09', meal_type: 'lunch' }, TODAY, 'Dahl de lentilles')).toBe('Dahl de lentilles est au menu demain midi.');
    expect(menuAddedLine({ date: '2026-12-09' }, TODAY)).toBeNull();
  });
});

describe('a menu state claimed after an order (blind spots 2026-12-08, portions.01)', () => {
  test('« est au menu de samedi » is a claim; « est déjà prévu au menu » is a read', () => {
    expect(MENU_STATE_CLAIM.test('Le Dahl de lentilles corail est au menu de samedi soir, pour six.')).toBe(true);
    expect(MENU_STATE_CLAIM.test('Le curry est maintenant au menu de jeudi.')).toBe(true);
    expect(MENU_STATE_CLAIM.test('Le gratin est déjà prévu au menu demain.')).toBe(false);
    expect(MENU_STATE_CLAIM.test('Je le mets au menu de jeudi soir ?')).toBe(false);
    expect(MENU_STATE_CLAIM.test('Je mets **Dahl de lentilles corail** au menu de samedi soir, pour six.')).toBe(true);
    expect(MENU_STATE_CLAIM.test('Je te le mets au menu de samedi soir, pour six ?')).toBe(false);
  });
});
