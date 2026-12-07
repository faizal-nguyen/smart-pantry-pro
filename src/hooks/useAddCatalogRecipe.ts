import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthSessionOptional } from '@/hooks/useAuthenticatedUser';
import { commandForIntent, executeStockCommand, finishIntent, pendingIntent } from '@/services/stockCommands';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';

export interface AddCatalogRecipeInput {
  catalogRecipeId: string;
  collections?: string[];
  personalNotes?: string;
}

/**
 * Saves a catalogue recipe in the account's recipes, without reading the library (V11-03 E1).
 * The link is confirmed by the atomic command and an owned readback.
 */
export function useAddCatalogRecipe() {
  const { user } = useAuthSessionOptional();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ catalogRecipeId, collections = [], personalNotes }: AddCatalogRecipeInput) => {
      const intent = `catalog-add:${catalogRecipeId}`;
      const { data: { session } } = await supabase.auth.getSession();
      if (!user || session?.user.id !== user.id) throw new Error('Reconnectez-vous à ce compte pour ajouter cette recette.');
      const pending = await pendingIntent(intent);
      if (pending && pending.command_type !== 'add_catalog_recipe') throw new Error('L’ajout précédent reste à vérifier.');
      const command = pending ?? await commandForIntent('add_catalog_recipe', intent, {
        catalog_recipe_id: catalogRecipeId, collections, ...(personalNotes ? { personal_notes: personalNotes } : {}),
      });
      const result = await executeStockCommand(command);
      const { data, error } = await supabase.from('user_recipes').select('*, catalog_recipe:recipes_catalog(*)')
        .eq('user_id', user.id).eq('id', result.user_recipe_id!).single();
      if (error || !data) throw error ?? new Error('L’ajout reste à vérifier. Réessayez.');
      await finishIntent(intent);
      return data;
    },
    onSuccess: () => {
      // The library listens to this event and reloads from its first page.
      dispatchAgentDbChanged(['user_recipes']);
      queryClient.invalidateQueries({ queryKey: ['user-recipes'] });
      queryClient.invalidateQueries({ queryKey: ['user-collections'] });
      queryClient.invalidateQueries({ queryKey: ['recipe-in-library'] });
    },
  });
}
