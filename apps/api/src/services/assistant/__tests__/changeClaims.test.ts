import { withoutChangeClaims } from '../changeClaims';

const CLAIM = /j['’]ai (?:bien )?ajout/iu;
const RECIPE = 'Fais dorer 300 g de poulet avec un oignon émincé, ajoute 200 g d’épinards, puis sers avec 150 g de riz. Compte vingt minutes.';

describe('a claim without a write loses only its sentence (blind spots 2026-12-08)', () => {
  test('the sentence that claims goes, the recipe and the rest stay', () => {
    expect(withoutChangeClaims(`${RECIPE} J’ai ajouté du pain à ta liste.\n\n**Le plus du chef :** dore bien le poulet.`, [CLAIM]))
      .toBe(`${RECIPE}\n\n**Le plus du chef :** dore bien le poulet.`);
  });

  test('a reply that is only the claim, or the claim and a chef line, has nothing left', () => {
    expect(withoutChangeClaims('J’ai ajouté deux kilos de pommes de terre.', [CLAIM])).toBeNull();
    expect(withoutChangeClaims('J’ai ajouté du pain.\n\n**Le plus du chef :** un pain de la veille fait de bons croûtons, et une longue phrase pour dépasser la limite de longueur.', [CLAIM])).toBeNull();
  });

  test('a reply without a claim is unchanged', () => {
    expect(withoutChangeClaims(RECIPE, [CLAIM])).toBe(RECIPE);
  });
});
