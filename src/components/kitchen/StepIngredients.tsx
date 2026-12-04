import { useId, useMemo } from 'react';
import { formatNumber, ingredientNameTokens, ingredientsInStep } from '@smart/shared';
import { ingredientAmount, type CookingIngredient } from '@/lib/ingredientAmount';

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
  // The page draws every second: the matching runs again only when the step or the names change.
  const namesKey = ingredients.map(ingredient => ingredient.ingredient_name).join('\u0000');
  const names = useMemo(() => namesKey.split('\u0000'), [namesKey]);
  const cited = useMemo(() => ingredients.length ? ingredientsInStep(step, names) : [], [step, names, ingredients.length]);
  const groups = useMemo(() => {
    const byName = new Map<string, number[]>();
    for (const index of cited) {
      const key = ingredientNameTokens(names[index]).join(' ');
      byName.set(key, [...(byName.get(key) ?? []), index]);
    }
    return [...byName.values()];
  }, [cited, names]);
  const amounts = (indexes: readonly number[]) => indexes.map(index => ingredientAmount(ingredients[index], servings, baseServings));
  const portions = `${formatNumber(servings, { maximumFractionDigits: 2 })} ${servings > 1 ? 'portions' : 'portion'}`;

  return <div className="space-y-3">
    {groups.length > 0 && <div className="space-y-1">
      <h3 id={headingId} className="font-semibold">Dans cette étape</h3>
      <ul aria-labelledby={headingId} className="space-y-1">
        {groups.map(indexes => <IngredientLine key={indexes[0]} name={ingredients[indexes[0]].ingredient_name} amounts={amounts(indexes)} />)}
      </ul>
      <p className="text-xs text-muted-foreground">Quantités pour toute la recette ({portions}).</p>
    </div>}
    {ingredients.length > 0 && <details className="kitchen-fold">
      <summary><h3 className="kitchen-fold-title">Tous les ingrédients ({ingredients.length})</h3></summary>
      <div><ul className="space-y-1">{ingredients.map((ingredient, index) => <IngredientLine key={index} name={ingredient.ingredient_name} amounts={[ingredientAmount(ingredient, servings, baseServings)]} />)}</ul></div>
    </details>}
  </div>;
}
