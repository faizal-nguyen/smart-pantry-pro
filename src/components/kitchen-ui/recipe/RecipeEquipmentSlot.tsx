import { capitalized } from '../today/todayLook';

/**
 * La place du matériel dans la fiche (PRP V11-08 « Ma cuisine », étape 1 du découpage) : la rangée
 * « Matériel » de la recette, et plus tard le bandeau « Adapter à ton rice cooker » (E3).
 *
 * Aujourd'hui, elle n'affiche que le matériel que la recette déclare déjà (`required_equipment`), sans
 * dire ce que tu possèdes : le référentiel et ton inventaire n'existent pas encore (E0, E1). Sans matériel
 * déclaré, elle ne rend rien. L'adaptation n'est pas branchée : aucun appel au modèle n'est fait ici.
 */
export function RecipeEquipmentSlot({ equipment }: { equipment: readonly string[] | null | undefined }) {
  const items = [...new Set((equipment ?? []).map(item => item.trim()).filter(Boolean))];
  if (!items.length) return null;
  return (
    <section aria-labelledby="recipe-equipment-title" className="mt-6">
      <h2 id="recipe-equipment-title" className="text-k15 font-semibold text-ink-2">Matériel</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map(item => (
          <li key={item} className="flex h-9 items-center rounded-full bg-canvas px-3.5 text-k14 font-semibold text-ink">{capitalized(item)}</li>
        ))}
      </ul>
      {/* E3 : le bandeau « Adapter à ton … » se placera ici, sous le matériel. */}
    </section>
  );
}
