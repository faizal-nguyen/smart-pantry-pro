import { useId } from 'react';
import { ingredientAmount, type CookingIngredient } from '@/lib/ingredientAmount';
import { portionsText, useStepIngredients } from '@/hooks/useStepIngredients';

interface IngredientLineProps { name: string; amounts: readonly string[] }

/** « Lait · 0,5 l »; the same ingredient listed twice keeps both amounts, joined, never added. */
export function IngredientLine({ name, amounts }: IngredientLineProps) {
  return <li className="break-words">{name} · {amounts.join(' + ')}</li>;
}

interface StepIngredientsProps {
  step: string;
  ingredients: readonly CookingIngredient[];
  servings: number;
  baseServings: number;
}

/**
 * V11-03 E5 — under a step, the ingredients it names (exact words only: nothing rather than a wrong
 * list), for the whole recipe at the portions chosen; every ingredient stays one tap away.
 */
export default function StepIngredients({ step, ingredients, servings, baseServings }: StepIngredientsProps) {
  const headingId = useId();
  const groups = useStepIngredients(step, ingredients, servings, baseServings);
  const portions = portionsText(servings);

  return <div className="space-y-3">
    {groups.length > 0 && <div className="space-y-1">
      <h3 id={headingId} className="font-semibold">Dans cette étape</h3>
      <ul aria-labelledby={headingId} className="space-y-1">
        {groups.map(group => <IngredientLine key={group.index} name={group.name} amounts={group.amounts} />)}
      </ul>
      <p className="text-xs text-muted-foreground">Quantités pour toute la recette ({portions}).</p>
    </div>}
    {ingredients.length > 0 && <details className="kitchen-fold">
      <summary><h3 className="kitchen-fold-title">Tous les ingrédients ({ingredients.length})</h3></summary>
      <div><ul className="space-y-1">{ingredients.map((ingredient, index) => <IngredientLine key={index} name={ingredient.ingredient_name} amounts={[ingredientAmount(ingredient, servings, baseServings)]} />)}</ul></div>
    </details>}
  </div>;
}
