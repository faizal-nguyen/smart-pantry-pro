import { Link } from 'react-router-dom';
import { recipeReferenceKey } from '@smart/shared';
import {useAuthenticatedUser} from '@/hooks/useAuthenticatedUser';
import {useRecipeListReturn} from '@/hooks/useRecipeListReturn';
import { useRecipes } from '@/hooks/useRecipes';
import { useRecipeLifecycle } from '@/hooks/useRecipeLifecycle';
import { useCatalogRecipes } from '@/hooks/useCatalogRecipes';
import { Button } from '@/components/ui/button';
import { recipeDetailPath } from '@/lib/recipeLinks';
import RecipeLifeCard, { type RecipeLifeCardRecipe } from './RecipeLifeCard';
import RecipeLibraryActions from './RecipeLibraryActions';
export default function RecipeSoon(){
  const recipes=useRecipes(),life=useRecipeLifecycle();
  const queued=life.data?.recipes.filter(s=>s.queued_at).sort((a,b)=>b.queued_at!.localeCompare(a.queued_at!))??[];
  const rows=new Map<string,RecipeLifeCardRecipe>(recipes.recipes.map(r=>[recipeReferenceKey({id:r.id,source:r.source??'recipes'}),r]));
  // Recipe fix 2026-12-06: a catalogue recipe queued without being saved is read from the catalogue, with its title and photo.
  const catalog=useCatalogRecipes(queued.filter(s=>s.recipe.source==='recipes_catalog').map(s=>s.recipe.id));
  for(const recipe of catalog.data??[])rows.set(recipeReferenceKey({id:recipe.id,source:'recipes_catalog'}),recipe);
  const loading=life.isLoading||recipes.loading||catalog.isLoading;
  const savePosition=useRecipeListReturn({owner:useAuthenticatedUser().id,ready:!loading,renderedKey:queued.map(s=>recipeReferenceKey(s.recipe)).join('|'),pages:1,hasNext:false,fetching:false,fetchNext:()=>undefined});
  if(loading)return <p role="status">Lecture de tes envies…</p>;
  if(life.isError||recipes.error)return <div role="alert"><p>Ta sélection ne peut pas être relue.</p><Button onClick={()=>{void life.refetch();void recipes.fetchRecipes();}}>Réessayer</Button></div>;
  return <section className="space-y-4"><div><h2 className="text-xl font-semibold">À cuisiner bientôt{queued.length?` · ${queued.length}`:''}</h2><p className="text-sm text-muted-foreground">Tes envies, sans date. Ouvre une recette pour la cuisiner, ajouter ce qui manque aux courses ou lui choisir une date.</p></div>
    {catalog.isError&&<div role="alert" className="rounded-lg border p-3 text-sm"><p>Les recettes du catalogue ne peuvent pas être relues.</p><Button className="min-h-11" variant="outline" onClick={()=>void catalog.refetch()}>Réessayer</Button></div>}
    {!queued.length?<div className="rounded-lg border p-5 space-y-3"><p>Touche « À cuisiner bientôt » sur une recette : elle s’affiche ici.</p><div className="flex flex-wrap gap-2"><Button className="min-h-11" asChild><Link to="/kitchen/recipes?tab=for-you">Voir mes idées</Link></Button><Button className="min-h-11" variant="outline" asChild><Link to="/kitchen/recipes?tab=library">Parcourir la bibliothèque</Link></Button></div></div>:<ul className="culinary-recipe-grid kitchen-library-grid">{queued.map(state=>{
      const key=recipeReferenceKey(state.recipe),recipe=rows.get(key);
      return recipe?<RecipeLifeCard key={key} recipe={recipe} state={state} onOpen={savePosition} reason="Tu as envie de la cuisiner."/>:<li key={key} className="rounded-lg border p-4 space-y-3"><Link className="inline-flex min-h-11 items-center underline" to={recipeDetailPath(state.recipe)}>Ouvrir la recette sélectionnée</Link><RecipeLibraryActions recipe={state.recipe} name="Cette recette"/></li>;
    })}</ul>}
  </section>;
}
