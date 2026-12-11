import { ChevronRight } from 'lucide-react';
import { Emoji } from '../Emoji';
import { KitchenSheet } from '../KitchenSheet';

export type AddRecipeChoice = 'write' | 'import' | 'discover';

interface AddRecipeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Imports en attente de vérification (lien, capture, partage). */
  pendingImports: number;
  onChoose: (choice: AddRecipeChoice) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

const CHOICES: { choice: AddRecipeChoice; emoji: string; title: string; detail: string }[] = [
  { choice: 'import', emoji: 'camera', title: 'Importer une recette', detail: 'Un lien, une capture, une photo de livre.' },
  { choice: 'write', emoji: 'cooking', title: 'Écrire une recette', detail: 'Les ingrédients et les étapes, à ta façon.' },
  { choice: 'discover', emoji: 'sparkles', title: 'Découvrir des sources', detail: 'Des sites et des comptes à suivre.' },
];

/** Le « + » de Recettes : une seule entrée pour ajouter, au lieu de trois boutons sur la page. */
export function AddRecipeSheet({ open, onOpenChange, pendingImports, onChoose, onCloseAutoFocus }: AddRecipeSheetProps) {
  return (
    <KitchenSheet open={open} onOpenChange={onOpenChange} onCloseAutoFocus={onCloseAutoFocus} title="Ajouter une recette" description="Importer, écrire ou découvrir une recette.">
      <div className="overflow-y-auto px-4 pb-8 pt-4">
        <p aria-hidden="true" className="px-1 text-k24 font-extrabold tracking-[-0.03em] text-ink">Ajouter une recette</p>
        <ul className="mt-4 overflow-hidden rounded-[24px] bg-canvas">
          {CHOICES.map(({ choice, emoji, title, detail }) => {
            const pending = choice === 'import' && pendingImports > 0;
            return (
              <li key={choice} className="border-b border-line last:border-0">
                <button type="button" onClick={() => onChoose(choice)}
                  aria-label={pending ? `${title}, ${pendingImports} à vérifier` : title}
                  className="flex min-h-[72px] w-full items-center gap-3.5 px-4 py-3 text-left outline-none hover:bg-elevated/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink">
                  <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-elevated"><Emoji name={emoji} size={30} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-k16 font-semibold text-ink">{title}</span>
                    <span className="block text-k13 text-ink-3">{detail}</span>
                  </span>
                  {pending && <span className="shrink-0 rounded-full bg-ink px-2.5 py-1 text-k12 font-bold tabular-nums text-page">{pendingImports}</span>}
                  <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </KitchenSheet>
  );
}
