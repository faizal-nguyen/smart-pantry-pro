/**
 * AddChefIdeaDialog — PRP-239 PR-D, V11-07.
 *
 * Turns a chef idea (an « Idées chef hors bibliothèque » block, or an idea of a written week plan)
 * into a recipe of the person's library. The dialog opens prefilled from the chef's text: a week-plan
 * idea gives its title, servings, duration, ingredients with amounts and steps (parseIdeaBlock); any
 * other text falls back to « first line → title, other lines → steps ». The person checks everything
 * before saving. Submit calls `POST /api/assistant/save-chef-idea`, which sanitizes the recipe (no pork,
 * no alcohol) and saves it once per command id; with a known slot, the recipe also takes it on the menu.
 *
 * No model call: the person is in the loop for everything that matters.
 */
import { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { parseIdeaBlock } from '@smart/shared';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { apiPost } from '@/lib/api';

/** The week-plan slot an idea was written for. */
export interface ChefIdeaSlot { date: string; meal_type: 'lunch' | 'dinner'; /** « mercredi soir » */ label: string }

interface AddChefIdeaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The chef's text for this idea. */
  ideaText: string;
  /** Optional conversation id so the saved recipe can be linked back. */
  conversationId?: string;
  /** Known for a week-plan idea: the recipe can go on the menu there. */
  slot?: ChefIdeaSlot;
}

interface IngredientRow {
  name: string;
  quantity?: string; // free-text in the UI, parsed before submit
  unit?: string;
  notes?: string;
}

interface SaveResponse {
  recipe_id: string;
  menu?: 'planned' | 'slot_taken' | 'failed';
  sanitization: {
    changes: Array<{ ruleId: string; oldValue: string; newValue: string }>;
    quality_flags: string[];
    violations_remaining: unknown[];
  };
}

interface Draft { title: string; servings: string; minutes: string; ingredients: IngredientRow[]; steps: string[] }

const MAX_SERVINGS = 100;
/** One save per opening: a second tap sends the same id and saves nothing more. */
const newCommandId = (): string => crypto.randomUUID();
const clean = (line: string) => line.replace(/^[*#\-–•]+\s*/, '').replace(/^\d+\.\s*/, '').replace(/\*\*/g, '').trim();
const decimal = (value: number) => String(value).replace('.', ',');

/** What the chef wrote, as recipe fields: structured when the block reads as a recipe, line by line otherwise. */
function draftOf(text: string): Draft {
  const idea = parseIdeaBlock(text);
  if (idea.title && (idea.ingredients.length > 0 || idea.steps.length > 0)) {
    return {
      title: idea.title.slice(0, 200),
      servings: idea.servings ? String(idea.servings) : '',
      minutes: idea.minutes !== null ? String(idea.minutes) : '',
      ingredients: idea.ingredients.map(ingredient => ({ name: ingredient.name, quantity: ingredient.quantity !== null ? decimal(ingredient.quantity) : '', unit: ingredient.unit ?? '' })),
      steps: idea.steps,
    };
  }
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return { title: clean(lines[0] ?? '').slice(0, 200), servings: '', minutes: '', ingredients: [], steps: lines.slice(1).map(clean).filter(Boolean) };
}

function savedNotice(response: SaveResponse, slot: ChefIdeaSlot | undefined): string {
  const policyHits = response.sanitization?.changes?.length ?? 0;
  const policy = policyHits > 0 ? ` Politique appliquée à ${policyHits} ingrédient(s).` : '';
  if (response.menu === 'planned' && slot) return `Elle est aussi au menu de ${slot.label}.${policy}`;
  if (response.menu === 'slot_taken' && slot) return `Un repas occupe déjà ${slot.label} : elle n’a pas été mise au menu.${policy}`;
  if (response.menu === 'failed') return `Le menu n’a pas pu être modifié : ajoute-la depuis Menus.${policy}`;
  return `Voir dans Mes recettes.${policy}`;
}

export function AddChefIdeaDialog({
  open,
  onOpenChange,
  ideaText,
  conversationId,
  slot,
}: AddChefIdeaDialogProps) {
  const initial = useMemo(() => draftOf(ideaText), [ideaText]);
  const [title, setTitle] = useState(initial.title);
  const [servings, setServings] = useState(initial.servings);
  const [minutes, setMinutes] = useState(initial.minutes);
  const [instructionsText, setInstructionsText] = useState(initial.steps.join('\n'));
  const [ingredients, setIngredients] = useState<IngredientRow[]>(initial.ingredients);
  const [onMenu, setOnMenu] = useState(true);
  const [commandId, setCommandId] = useState(newCommandId);
  const [saving, setSaving] = useState(false);

  // Re-parse when the dialog re-opens, possibly on another idea; a new opening is a new save.
  useEffect(() => {
    if (open) {
      setTitle(initial.title);
      setServings(initial.servings);
      setMinutes(initial.minutes);
      setInstructionsText(initial.steps.join('\n'));
      setIngredients(initial.ingredients);
      setOnMenu(true);
      setCommandId(newCommandId());
    }
  }, [open, initial]);

  const addIngredient = (): void => {
    setIngredients((prev) => [...prev, { name: '' }]);
  };

  const updateIngredient = (idx: number, patch: Partial<IngredientRow>): void => {
    setIngredients((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    );
  };

  const removeIngredient = (idx: number): void => {
    setIngredients((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (): Promise<void> => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.error('Titre manquant', { description: 'Donne un nom à cette recette avant de l’enregistrer.' });
      return;
    }
    const instructions = instructionsText.split(/\n+/).map(clean).filter(Boolean);
    if (instructions.length === 0) {
      toast.error('Étapes manquantes', { description: 'Décris au moins une étape.' });
      return;
    }
    const servingsCount = Number(servings);
    if (!Number.isInteger(servingsCount) || servingsCount < 1 || servingsCount > MAX_SERVINGS) {
      toast.error('Portions manquantes', { description: 'Indique pour combien de personnes, de 1 à 100.' });
      return;
    }
    const duration = minutes.trim() ? Number(minutes) : undefined;
    if (duration !== undefined && (!Number.isInteger(duration) || duration < 0)) {
      toast.error('Durée illisible', { description: 'Indique la durée en minutes, ou laisse-la vide.' });
      return;
    }
    const cleanedIngredients = ingredients
      .map((i) => {
        const quantity = i.quantity ? Number.parseFloat(i.quantity.replace(',', '.')) : undefined;
        return {
          name: i.name.trim(),
          quantity: quantity !== undefined && Number.isFinite(quantity) && quantity >= 0 ? quantity : undefined,
          unit: i.unit?.trim() || undefined,
          notes: i.notes?.trim() || undefined,
        };
      })
      .filter((i) => i.name.length > 0);
    if (cleanedIngredients.length === 0) {
      toast.error('Ingrédients manquants', { description: 'Ajoute au moins un ingrédient.' });
      return;
    }

    setSaving(true);
    try {
      const res = await apiPost<SaveResponse>('/assistant/save-chef-idea', {
        command_id: commandId,
        title: trimmedTitle,
        servings: servingsCount,
        ...(duration !== undefined ? { minutes: duration } : {}),
        instructions,
        ingredients: cleanedIngredients,
        conversation_id: conversationId,
        ...(slot && onMenu ? { slot: { date: slot.date, meal_type: slot.meal_type } } : {}),
      });
      toast('Recette ajoutée', { description: savedNotice(res, slot) });
      onOpenChange(false);
    } catch (err) {
      toast.error('Échec de l’enregistrement', {
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ajouter cette idée à mes recettes</DialogTitle>
          <DialogDescription>
            Vérifie le titre, les portions, les ingrédients et les étapes. La politique
            zéro porc / zéro alcool est appliquée automatiquement lors
            de l'enregistrement.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="chef-idea-title">Titre</Label>
            <Input
              id="chef-idea-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ex. Bibimbap maison"
              maxLength={200}
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1 space-y-1">
              <Label htmlFor="chef-idea-servings">Personnes</Label>
              <Input id="chef-idea-servings" inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value)} placeholder="2" />
            </div>
            <div className="flex-1 space-y-1">
              <Label htmlFor="chef-idea-minutes">Durée (min)</Label>
              <Input id="chef-idea-minutes" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="30" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label>Ingrédients</Label>
              <Button type="button" variant="outline" size="sm" onClick={addIngredient}>
                <Plus className="h-3 w-3 mr-1" />
                Ajouter
              </Button>
            </div>
            {ingredients.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                Aucun ingrédient : ajoutes-en au moins un.
              </p>
            ) : (
              <div className="space-y-2">
                {ingredients.map((ing, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      placeholder="Nom"
                      aria-label={`Ingrédient ${idx + 1}`}
                      value={ing.name}
                      onChange={(e) => updateIngredient(idx, { name: e.target.value })}
                      className="flex-1"
                    />
                    <Input
                      placeholder="Qté"
                      aria-label={`Quantité ${idx + 1}`}
                      value={ing.quantity ?? ''}
                      onChange={(e) => updateIngredient(idx, { quantity: e.target.value })}
                      className="w-16"
                    />
                    <Input
                      placeholder="Unité"
                      aria-label={`Unité ${idx + 1}`}
                      value={ing.unit ?? ''}
                      onChange={(e) => updateIngredient(idx, { unit: e.target.value })}
                      className="w-20"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeIngredient(idx)}
                      aria-label="Supprimer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="chef-idea-instructions">Étapes (une par ligne)</Label>
            <Textarea
              id="chef-idea-instructions"
              value={instructionsText}
              onChange={(e) => setInstructionsText(e.target.value)}
              rows={8}
              placeholder="1. Couper les légumes&#10;2. Faire revenir à feu vif&#10;…"
            />
          </div>

          {slot && (
            <div className="flex items-center gap-2">
              <input type="checkbox" id="chef-idea-menu" className="h-5 w-5 shrink-0" checked={onMenu} disabled={saving} onChange={(e) => setOnMenu(e.target.checked)} />
              <Label htmlFor="chef-idea-menu">Mettre aussi au menu de {slot.label}</Label>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Annuler
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default AddChefIdeaDialog;
