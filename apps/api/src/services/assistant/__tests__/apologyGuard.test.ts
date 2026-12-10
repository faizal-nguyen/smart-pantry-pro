import { APOLOGY_REWRITE_INSTRUCTION, apologyOnly } from '../apologyGuard';

// The replies of the iPhone conversations of 2026-12-10, word for word.
const RASAM_ALONE = 'Tu as raison : je t’ai proposé le rasam comme un dîner complet, alors qu’il se sert généralement avec du riz et peut s’accompagner d’un plat de légumes ou de lentilles. J’aurais dû vérifier ce qui permettait de composer un vrai repas avec ton stock, plutôt que de te laisser compléter ça toi-même.';
const HOUSEHOLD = 'Oui, tu as raison : chez vous, le rasam se sert avec du riz et du poulet tandoori frit. J’aurais dû tenir compte de cet accompagnement au lieu de présenter le rasam seul comme un dîner.';
const CHEF = 'C’est mon rôle ici, et tu as raison d’attendre un conseil fiable. Je t’ai donné des repères contradictoires pour tes pilons : c’était une erreur de ma part. J’aurais dû te donner un point de contrôle adapté à leur taille et à ton Ninja, pas un temps de cuisson trop affirmatif.';

describe('a reply that only owns a mistake (iPhone 2026-12-10)', () => {
  test.each([['the rasam offered alone', RASAM_ALONE], ['the household usage', HOUSEHOLD], ['« T’es chef non ? »', CHEF]])('%s is apology only', (_label, reply) => {
    expect(apologyOnly(reply)).toBe(true);
  });

  test.each([
    ['a corrected proposal with figures', 'Tu as raison, le rasam se sert sur du riz : compte 150 g de riz basmati pour deux, lancé avant le rasam.'],
    ['a gesture', 'Tu as raison. Lance le riz, puis sers le rasam par-dessus avec le poulet.'],
    ['a question', 'Tu as raison : ils étaient petits ou plutôt gros, tes pilons ?'],
    ['a list', 'Tu as raison, voici le repas :\n- le rasam\n- le riz basmati'],
    ['no mistake owned', 'Le rasam se sert sur du riz, avec un plat de légumes ou de lentilles.'],
    ['a long answer', `Tu as raison. ${'Le rasam se sert sur du riz, avec un plat de légumes. '.repeat(15)}`],
  ])('%s is not', (_label, reply) => {
    expect(apologyOnly(reply)).toBe(false);
  });

  test('the rewrite asks for the corrected answer, validated by the owner', () => {
    expect(APOLOGY_REWRITE_INSTRUCTION).toBe('Ta réponse ne fait que reconnaître une erreur, sans rien apporter. Réécris-la : une phrase au plus pour reconnaître ce qui était faux, puis la réponse corrigée et complète (le repas avec ce qui l’accompagne, les quantités et l’ordre des gestes, ou le protocole entier avec ses chiffres).');
  });
});
