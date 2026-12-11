import { Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FieldError, FormSection } from './RecipeEditParts';
import { inputClass, invalidProps } from './recipeEditStyles';
import { fieldId, MAX_NOTES, MAX_UNIT, UNIT_SUGGESTIONS, type FormErrors, type IngredientForm, type StepForm } from './recipeEditModel';

const removeButton = 'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-3 outline-none hover:bg-elevated hover:text-rose-ink focus-visible:ring-2 focus-visible:ring-ink/40';
const addButton = 'mt-3 flex min-h-12 scroll-mt-24 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-elevated text-k16 font-semibold text-ink shadow-card ring-1 ring-line outline-none focus-visible:ring-2 focus-visible:ring-ink/40';
const smallLabel = 'block text-k13 font-semibold text-ink-3';
const smallInput = cn(inputClass, 'mt-1 h-12 bg-elevated text-k16');

export interface IngredientsEditorProps {
  ingredients: IngredientForm[];
  errors: FormErrors;
  onChange: (key: string, patch: Partial<IngredientForm>) => void;
  onAdd: () => void;
  onRemove: (key: string) => void;
}

/** Les ingrédients, un par carte : nom, quantité et unité, précision, facultatif. */
export function IngredientsEditor({ ingredients, errors, onChange, onAdd, onRemove }: IngredientsEditorProps) {
  return (
    <FormSection id="edit-ingredients" title="Ingrédients" hint="Pour le nombre de portions indiqué plus haut.">
      <div>
        <ol aria-labelledby="edit-ingredients" className="space-y-3">
          {ingredients.map((item, index) => {
            const name = fieldId.ingredientName(item.key);
            const quantity = fieldId.ingredientQuantity(item.key);
            const unit = fieldId.ingredientUnit(item.key);
            const notes = fieldId.ingredientNotes(item.key);
            const optional = `ingredient-optional-${item.key}`;
            // Les mêmes libellés sur chaque carte : la liste des champs d'un lecteur d'écran dit aussi la ligne.
            const which = <span className="sr-only"> (ingrédient {index + 1})</span>;
            return (
              <li key={item.key} className="rounded-[22px] bg-canvas p-3">
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={name} className={smallLabel}>Ingrédient {index + 1}</label>
                    <input id={name} value={item.name} onChange={event => onChange(item.key, { name: event.target.value })}
                      autoComplete="off" maxLength={255} {...invalidProps(name, errors[name])} className={smallInput} />
                  </div>
                  <button type="button" onClick={() => onRemove(item.key)} disabled={ingredients.length === 1}
                    aria-label={`Retirer l’ingrédient ${item.name.trim() || index + 1}`} className={cn(removeButton, 'disabled:invisible')}>
                    <Trash2 className="size-[18px]" aria-hidden="true" />
                  </button>
                </div>
                <FieldError id={name} message={errors[name]} />
                <div className="mt-2 grid grid-cols-[2fr_3fr] gap-2">
                  <div>
                    <label htmlFor={quantity} className={smallLabel}>Quantité{which}</label>
                    <input id={quantity} value={item.quantity} onChange={event => onChange(item.key, { quantity: event.target.value })}
                      inputMode="decimal" autoComplete="off" {...invalidProps(quantity, errors[quantity])} className={smallInput} />
                  </div>
                  <div>
                    <label htmlFor={unit} className={smallLabel}>Unité{which}</label>
                    <input id={unit} value={item.unit} onChange={event => onChange(item.key, { unit: event.target.value })}
                      list="unit-suggestions" autoComplete="off" maxLength={MAX_UNIT} {...invalidProps(unit, errors[unit])} className={smallInput} />
                  </div>
                </div>
                <FieldError id={quantity} message={errors[quantity]} />
                <FieldError id={unit} message={errors[unit]} />
                <div className="mt-2">
                  <label htmlFor={notes} className={smallLabel}>Précision{which}</label>
                  <input id={notes} value={item.notes} onChange={event => onChange(item.key, { notes: event.target.value })}
                    placeholder="en dés, ciselé…" autoComplete="off" maxLength={MAX_NOTES} {...invalidProps(notes, errors[notes])} className={smallInput} />
                  <FieldError id={notes} message={errors[notes]} />
                </div>
                <label htmlFor={optional} className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 px-1 text-k15 text-ink-2">
                  <input id={optional} type="checkbox" checked={!item.essential} onChange={event => onChange(item.key, { essential: !event.target.checked })}
                    className="size-5 shrink-0 cursor-pointer accent-ink" />
                  Facultatif{which}
                </label>
              </li>
            );
          })}
        </ol>
        <datalist id="unit-suggestions">{UNIT_SUGGESTIONS.map(value => <option key={value} value={value} />)}</datalist>
        <button id={fieldId.addIngredient} type="button" onClick={onAdd} {...invalidProps(fieldId.addIngredient, errors[fieldId.addIngredient])} className={addButton}>
          <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" /> Ajouter un ingrédient
        </button>
        <FieldError id={fieldId.addIngredient} message={errors[fieldId.addIngredient]} />
      </div>
    </FormSection>
  );
}

export interface StepsEditorProps {
  steps: StepForm[];
  errors: FormErrors;
  onChange: (key: string, text: string) => void;
  onAdd: () => void;
  onRemove: (key: string) => void;
}

/** Les étapes, numérotées ; une étape vide est laissée de côté à l'enregistrement. */
export function StepsEditor({ steps, errors, onChange, onAdd, onRemove }: StepsEditorProps) {
  return (
    <FormSection id="edit-steps" title="Étapes">
      <div>
        <ol aria-labelledby="edit-steps" className="space-y-3">
          {steps.map((step, index) => {
            const id = fieldId.step(step.key);
            return (
              <li key={step.key} className="flex items-start gap-2">
                <span aria-hidden="true" className="mt-3 grid size-7 shrink-0 place-items-center rounded-full bg-ink text-k13 font-bold text-page">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <label htmlFor={id} className="sr-only">Étape {index + 1}</label>
                  <textarea id={id} value={step.text} onChange={event => onChange(step.key, event.target.value)} rows={3}
                    {...invalidProps(id, errors[id])}
                    className={cn(inputClass, 'min-h-24 resize-y py-3 text-k16 leading-snug')} />
                  <FieldError id={id} message={errors[id]} />
                </div>
                <button type="button" onClick={() => onRemove(step.key)} disabled={steps.length === 1}
                  aria-label={`Retirer l’étape ${index + 1}`} className={cn(removeButton, 'mt-1 hover:bg-canvas disabled:invisible')}>
                  <Trash2 className="size-[18px]" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ol>
        <button id="add-step" type="button" onClick={onAdd} className={addButton}>
          <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" /> Ajouter une étape
        </button>
      </div>
    </FormSection>
  );
}
