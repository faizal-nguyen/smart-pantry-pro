import { APP_LOCALE, equipmentFromTerm, equipmentLabel } from '@smart/shared';
import { capitalized } from '../today/todayLook';

/**
 * La place du matériel dans la fiche (PRP V11-08 « Ma cuisine », étape 1 du découpage) : la rangée
 * « Matériel » de la recette, et plus tard le bandeau « Adapter à ton rice cooker » (E3).
 *
 * Elle affiche le matériel que la recette déclare (`required_equipment`), sous les libellés du référentiel
 * partagé (E0) et sans doublon (« plaque » et « plaques » ne font qu'un). Ce que tu possèdes n'y est pas
 * encore comparé (E2). Sans matériel déclaré, elle ne rend rien. L'adaptation n'est pas branchée.
 */
export function RecipeEquipmentSlot({ equipment }: { equipment: readonly string[] | null | undefined }) {
  const byKey = new Map<string, string>();
  for (const term of equipment ?? []) {
    if (!term.trim()) continue;
    const key = equipmentFromTerm(term) ?? term.trim().toLocaleLowerCase(APP_LOCALE);
    if (!byKey.has(key)) byKey.set(key, equipmentLabel(term));
  }
  const items = [...byKey.values()];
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
