import { recipeDurationMinutes } from '@smart/shared';
import { Pressable } from '../Pressable';
import { SectionHeader } from '../SectionHeader';
import { RecipeTile } from './RecipeTile';
import type { RecipeShelvesData, ShelfItem } from './useRecipeShelves';

/**
 * Les étagères de Recettes quand on parcourt sans chercher. Une envie gardée qui ne peut plus être relue
 * reste une carte : elle ouvre sa fiche, d'où on peut la retirer (comme l'onglet actuel).
 */
export function RecipeShelves({ shelves, onOpen }: { shelves: RecipeShelvesData; onOpen: (anchor: string) => void }) {
  if (shelves.loading) return null;
  if (shelves.failed) {
    return (
      <div role="alert" className="mx-4 mt-8 rounded-[22px] bg-rose p-4">
        <p className="text-k15 font-semibold text-rose-ink">Tes envies et tes recettes à redécouvrir ne peuvent pas être relues.</p>
        <Pressable onClick={shelves.retry} className="mt-3 h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Réessayer</Pressable>
      </div>
    );
  }
  return (
    <>
      {shelves.catalogFailed && (
        <div role="alert" className="mx-4 mt-8 rounded-[22px] bg-rose p-4">
          <p className="text-k15 font-semibold text-rose-ink">Les recettes du catalogue que tu as gardées ne peuvent pas être relues.</p>
          <Pressable onClick={shelves.retryCatalog} className="mt-3 h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Réessayer</Pressable>
        </div>
      )}
      {shelves.soon.length > 0 && <Shelf id="recipes-soon" title="À cuisiner bientôt" items={shelves.soon} onOpen={onOpen} />}
      {shelves.rediscover.length > 0 && <Shelf id="recipes-rediscover" title="À redécouvrir" items={shelves.rediscover} onOpen={onOpen} />}
    </>
  );
}

function Shelf({ id, title, items, onOpen }: { id: string; title: string; items: ShelfItem[]; onOpen: (anchor: string) => void }) {
  return (
    <section aria-labelledby={id} className="mt-9">
      <SectionHeader id={id} title={title} />
      <ul className="k-no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
        {items.map(({ anchor, reference, recipe, detail }) => (
          <li key={anchor} id={anchor}>
            <RecipeTile variant="shelf" reference={reference} name={recipe?.name ?? 'Recette gardée'} imageUrl={recipe?.image_url}
              minutes={recipe ? recipeDurationMinutes(recipe) : null} detail={detail} anchor={anchor} onOpen={onOpen} trackExposure={!!recipe} />
          </li>
        ))}
      </ul>
    </section>
  );
}
