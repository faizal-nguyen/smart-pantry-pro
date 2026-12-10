import { AnimateNumber } from 'motion-plus/react';
import { APP_LOCALE, type StockMissing } from '@smart/shared';
import { Emoji } from '../Emoji';
import { emojiForProduct } from '../stock/stockLook';
import { ingredientStates, scaledQuantity } from './recipeLook';

export interface RecipeIngredientRow {
  id: string;
  ingredient_name: string;
  quantity: number | null;
  unit: string | null;
  is_essential: boolean;
  notes?: string | null;
}

export interface RecipeIngredientsProps {
  ingredients: readonly RecipeIngredientRow[];
  /** Portions choisies / portions de base ; null si les portions de base manquent. */
  scale: number | null;
  servings: number | undefined;
  /** Les manquants de l'évaluation à jour ; rien tant qu'elle se relit. */
  missing?: readonly StockMissing[];
}

/**
 * Les ingrédients pour les portions choisies (prototype validé) : une icône, le nom, ce qui manque, et la
 * quantité qui suit le nombre de personnes.
 */
export function RecipeIngredients({ ingredients, scale, servings, missing }: RecipeIngredientsProps) {
  const states = ingredientStates(ingredients, missing);
  const unscaled = scale == null && ingredients.some(item => item.quantity != null);
  return (
    <section aria-labelledby="recipe-ingredients-title" className="mt-8">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="recipe-ingredients-title" className="text-k22 font-bold tracking-[-0.02em] text-ink">Ingrédients</h2>
        {servings ? <span className="text-k15 font-medium text-ink-3">pour {servings} pers.</span> : null}
      </div>
      {unscaled && <p className="mt-1 text-k13 text-ink-3">Quantités enregistrées ; leur adaptation aux portions est à vérifier.</p>}
      {!ingredients.length ? (
        <p className="mt-3 rounded-[20px] bg-canvas p-4 text-k15 text-ink-3">Liste d’ingrédients à renseigner.</p>
      ) : (
        <ul className="mt-2">
          {ingredients.map(ingredient => {
            const state = states.get(ingredient.id);
            const amount = scaledQuantity(ingredient.quantity, scale);
            return (
              <li key={ingredient.id} className="flex items-center gap-3.5 border-b border-line py-2.5 last:border-0">
                <div className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-canvas" aria-hidden="true">
                  <Emoji name={emojiForProduct(ingredient.ingredient_name)} size={30} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-k16 font-semibold leading-snug text-ink">
                    {ingredient.ingredient_name}
                    {!ingredient.is_essential && <span className="font-normal text-ink-3"> (facultatif)</span>}
                  </p>
                  {state === 'buy' && <p className="text-k14 font-semibold text-rose-ink">Manque</p>}
                  {state === 'verify' && <p className="text-k14 font-semibold text-amber-ink">En stock, quantité à vérifier</p>}
                  {ingredient.notes && <p className="text-k13 text-ink-3">{ingredient.notes}</p>}
                </div>
                <span className="flex shrink-0 items-baseline gap-1 text-k16 font-semibold text-ink">
                  {amount == null ? <span className="text-k14 font-medium text-ink-3">Quantité à vérifier</span> : (
                    <>
                      <AnimateNumber locales={APP_LOCALE} className="tabular-nums">{amount}</AnimateNumber>
                      {ingredient.unit && <span className="text-k14 font-medium text-ink-3">{ingredient.unit}</span>}
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Les étapes en cartes numérotées (prototype validé). */
export function RecipeSteps({ instructions }: { instructions: readonly string[] }) {
  return (
    <section aria-labelledby="recipe-steps-title" className="mt-8">
      <h2 id="recipe-steps-title" className="text-k22 font-bold tracking-[-0.02em] text-ink">Étapes</h2>
      {!instructions.length ? (
        <p className="mt-3 rounded-[20px] bg-canvas p-4 text-k15 text-ink-3">Aucune instruction disponible.</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {instructions.map((instruction, index) => (
            <li key={index} className="flex gap-4 rounded-[24px] bg-canvas p-4">
              <span className="w-7 shrink-0 text-k28 font-extrabold leading-none tracking-[-0.04em] text-ink/25 tabular-nums" aria-hidden="true">{index + 1}</span>
              <p className="flex-1 text-k16 leading-[1.45] text-ink"><span className="sr-only">Étape {index + 1} : </span>{instruction}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
