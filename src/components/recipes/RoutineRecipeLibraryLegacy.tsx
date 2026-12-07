import RecipeLibraryActions from './RecipeLibraryActions';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { APP_LOCALE, recipeNameMatchScore, CUISINES, cuisineKey, cuisineLabel, recipeMatchesCuisine, normalizeIngredientName, recipeDurationMinutes, resolveRecipeImageUrl } from '@smart/shared';
import { supabase } from '@/integrations/supabase/client';
import { useRecipes } from '@/hooks/useRecipes';
import { useRecipeFavorites } from '@/hooks/useRecipeFavorites';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRoutineCatalog } from '@/hooks/useRoutineCatalog';
import PersonalizedRecipeSuggestions from './PersonalizedRecipeSuggestions';
import RecipePreview from './RecipePreview';
import { recipeDetailPath } from '@/lib/recipeLinks';
import { useUserRecipes, type UserRecipe } from '@/hooks/useUserRecipes';
import { useEffect, useRef, useState } from 'react';
import {useRecipeListReturn} from '@/hooks/useRecipeListReturn';
import { useCulinaryDesign } from '@/contexts/CulinaryDesignContext';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
/** V11-03 E1: the former library, kept unchanged for the rollback switch (RECIPE_LIBRARY_SERVER_ENABLED=false). Removed after E3 is validated. */
export default function RoutineRecipeLibraryLegacy({ onAdd,isAdding }: { onAdd:(id:string,name:string)=>void;isAdding:boolean }) {
  const library=useUserRecipes().recipes;
  return <FormerRoutineRecipeLibrary library={library} onAdd={onAdd} isAdding={isAdding} />;
}
function FormerRoutineRecipeLibrary({ library,onAdd,isAdding }: { library:UserRecipe[];onAdd:(id:string,name:string)=>void;isAdding:boolean }) {
  const user=useAuthenticatedUser(), recipes=useRecipes(), favorites=useRecipeFavorites();
  const design=useCulinaryDesign();
  const [suggestionsOpen,setSuggestionsOpen]=useState(false);
  const searchRef=useRef<HTMLInputElement>(null),browseOnClose=useRef(false);
  const location=useLocation();
  useEffect(()=>{ if (location.hash==='#recipe-search') searchRef.current?.focus(); },[location.hash]);
  const [params,setParams]=useSearchParams(), search=params.get('search') ?? '', filter=params.get('filter') ?? 'all';
  const ingredient=params.get('ingredient'), ingredientName=params.get('ingredient_name') ?? '';
  const cuisine=cuisineKey(params.get('cuisine')??'');
  const catalogQuery=useRoutineCatalog(search);

  const cuisineOptions=new Map<string,string>(CUISINES.map(c=>[c.key,c.label]));
  for(const row of recipes.recipes)if(row.cuisine_category)cuisineOptions.set(cuisineKey(row.cuisine_category),cuisineLabel(row.cuisine_category));
  const ingredients=useQuery({ queryKey:['routine-library-ingredients',user.id,recipes.recipes.map(row=>row.id)],enabled:!!ingredient && recipes.recipes.length>0,queryFn:async({ signal })=>{
    const { data,error }=await supabase.from('recipe_ingredients').select('recipe_id,ingredient_name,inventory_product_id').in('recipe_id',recipes.recipes.map(row=>row.id)).abortSignal(signal);
    if (error) throw new Error('Les ingrédients des recettes ne peuvent pas être lus.');return data ?? [];
  } });
  const containsIngredient=(values:unknown) => Array.isArray(values) && values.some(value=>value && typeof value==='object' && normalizeIngredientName(String(value.ingredient_name ?? value.name ?? ''))===normalizeIngredientName(ingredientName));
  const catalog=catalogQuery.data?.pages.flatMap(page=>page.rows) ?? [];
  const update=(patch:Record<string,string>) => setParams(prev => { const next=new URLSearchParams(prev); for (const [key,value] of Object.entries(patch)) next.set(key,value); return next; },{ replace:true });
  const legacyFavorites=new Set(library.filter(row=>(row.personal_rating ?? 0)>=4).map(row=>row.id));
  // A catalogue recipe already saved shows once, as saved: its wrapper carries the catalogue id (canonicalId).
  const rows=(() => {
    const merged=[...recipes.recipes.map(row=>({ id:row.id,source:row.source ?? 'recipes' as const,name:row.name,cuisine:row.cuisine_category,tags:row.tags,image:resolveRecipeImageUrl(row.image_url),imageOrigin:row.image_origin ?? null,duration:recipeDurationMinutes(row),servings:row.servings,own:row.user_id===user.id,catalog:false,queuedAs:row.source==='user_recipes' && row.canonicalId && row.canonicalId!==row.id ? { id:row.canonicalId,source:'recipes_catalog' as const } : undefined,hasIngredient:!ingredient || ingredients.data?.some(value=>value.recipe_id===row.id && (value.inventory_product_id===ingredient || normalizeIngredientName(value.ingredient_name)===normalizeIngredientName(ingredientName))) || containsIngredient(row.inlineIngredients) })),...catalog.filter(row=>!recipes.recipes.some(item=>item.source==='user_recipes' && item.canonicalId===row.id)).map(row=>({ id:row.id,source:'recipes_catalog' as const,name:row.title,cuisine:row.cuisine_category,tags:row.tags,image:resolveRecipeImageUrl(row.photo_url),imageOrigin:'catalog' as const,duration:recipeDurationMinutes(row),servings:row.servings,own:false,catalog:true,queuedAs:undefined,hasIngredient:!ingredient || containsIngredient(row.ingredients_json) }))];
    return merged.filter(row => (!cuisine||recipeMatchesCuisine(row.cuisine,row.tags,cuisine)) && row.hasIngredient && (!search.trim()||recipeNameMatchScore(row.name,search)>0) && (filter!=='personal' || row.own) && (filter!=='favorites' || favorites.isFavorite(row.id) || legacyFavorites.has(row.id)));
  })();
  const savePosition=useRecipeListReturn({owner:user.id,ready:!recipes.loading&&!catalogQuery.isLoading&&!favorites.isLoading&&(!ingredient||!ingredients.isLoading),renderedKey:rows.map(r=>`${r.source}:${r.id}`).join('|'),pages:catalogQuery.data?.pages.length??0,hasNext:!!catalogQuery.hasNextPage,fetching:!!catalogQuery.isFetchingNextPage,fetchNext:catalogQuery.fetchNextPage});
  return <section className="kitchen-library" data-culinary-view={design}>
    <div className="kitchen-library-toolbar">
      <label id="recipe-search" className="kitchen-search">Rechercher parmi toutes les recettes<Input ref={searchRef} type="search" className="h-11" placeholder="Un plat, une envie…" value={search} onChange={e=>update({ search:e.target.value })} /></label>
      <label className="kitchen-cuisine-filter text-sm">Type de cuisine<select aria-label="Type de cuisine" className="culinary-select min-h-11" value={cuisine} onChange={e=>update({cuisine:e.target.value})}><option value="">Toutes les cuisines</option>{[...cuisineOptions].sort((a,b)=>a[1].localeCompare(b[1], APP_LOCALE)).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <Dialog open={suggestionsOpen} onOpenChange={setSuggestionsOpen}><DialogTrigger asChild><Button variant="outline" className="min-h-11">Idées avec mon stock</Button></DialogTrigger><DialogContent className="routine-dialog max-w-3xl" onCloseAutoFocus={event=>{ if (browseOnClose.current) { event.preventDefault();browseOnClose.current=false;searchRef.current?.focus(); } }}><DialogHeader><DialogTitle>Idées avec ton stock</DialogTitle><DialogDescription>Des propositions pour ce repas, selon les informations connues.</DialogDescription></DialogHeader><PersonalizedRecipeSuggestions onBrowse={()=>{ browseOnClose.current=true;setSuggestionsOpen(false); }} /></DialogContent></Dialog>
    </div>
    <div className="kitchen-library-filters"><div className="kitchen-filter-pills" role="group" aria-label="Origine des recettes">{[['all','Toutes'],['personal','Mes recettes'],['favorites','Favoris']].map(([value,label])=><Button key={value} className="min-h-11" aria-pressed={filter===value} variant={filter===value ? 'secondary':'ghost'} onClick={()=>update({ filter:value })}>{label}</Button>)}</div><p className="kitchen-result-count">{recipes.loading || catalogQuery.isLoading ? 'Chargement des recettes…' : <>{rows.length} {rows.length===1 ? 'recette affichée':'recettes affichées'}</>}</p></div>
    {ingredient && <div className="rounded-lg border p-3"><p>Avec l’ingrédient : {ingredientName || 'produit sélectionné'}</p><Button className="min-h-11" variant="ghost" onClick={()=>setParams(previous=>{ const next=new URLSearchParams(previous);next.delete('ingredient');next.delete('ingredient_name');return next; },{ replace:true })}>Retirer ce filtre</Button>{ingredients.isFetching && <p role="status">Chargement des ingrédients…</p>}{ingredients.error && <p role="alert">{ingredients.error.message}<Button className="min-h-11" variant="outline" onClick={()=>void ingredients.refetch()}>Réessayer</Button></p>}</div>}
    {(recipes.error || favorites.error || catalogQuery.error) && <p role="alert">{recipes.error ? 'Impossible de charger une partie des recettes.' : favorites.error?.message ?? catalogQuery.error?.message}<Button className="min-h-11" variant="outline" onClick={()=>{ void recipes.fetchRecipes(); void favorites.refetch(); void catalogQuery.refetch(); }}>Réessayer</Button></p>}
    {recipes.loading || catalogQuery.isLoading ? <p role="status">Chargement des recettes…</p> : !rows.length ? <div className="rounded-lg bg-muted p-4 space-y-3"><p>Aucune recette pour cette recherche.</p>{(search || ingredient || cuisine || filter!=='all') && <Button variant="outline" className="min-h-11" onClick={()=>setParams(previous=>{ const next=new URLSearchParams(previous);for (const key of ['search','ingredient','ingredient_name','filter','cuisine']) next.delete(key);return next; },{ replace:true })}>Retirer les filtres et la recherche</Button>}<Button variant="outline" className="min-h-11" asChild><Link to="/kitchen/recipes?tab=import">Ajouter une recette</Link></Button></div> : <ul className="culinary-recipe-grid kitchen-library-grid" aria-label="Bibliothèque de recettes">{rows.map((row,index)=><li id={`recipe-card-${row.source}-${row.id}`} key={`${row.source}:${row.id}`} className="culinary-recipe-card kitchen-library-card">
      <Link to={recipeDetailPath({ id:row.id,source:row.source })} state={{recipeLibraryUrl:location.pathname+location.search}} onClick={()=>savePosition(`recipe-card-${row.source}-${row.id}`)} className="culinary-recipe-link">
        <RecipePreview imageUrl={row.image} title={row.name} decorative priority={index===0} className="culinary-recipe-photo" caption={row.source==='user_recipes' && row.imageOrigin==='catalog' ? 'Photo du catalogue' : undefined} />
        <div className="culinary-recipe-copy"><h2 className="kitchen-card-title">{row.name}</h2><p className="mt-1 text-sm text-muted-foreground">{row.duration==null ? 'Durée à vérifier' : `${row.duration} min`} · {row.servings ? `${row.servings} portions` : 'Portions à vérifier'}</p><span className="mt-1 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Voir la recette</span></div>
      </Link>
      <p className="kitchen-library-origin">{row.own ? 'Mes recettes' : 'Catalogue'}</p>
      {/* Recipe fix 2026-12-06: « À cuisiner bientôt » on every card, catalogue ones included. */}
      <div className="p-3 space-y-2"><RecipeLibraryActions recipe={{id:row.id,source:row.source}} queuedAs={row.queuedAs} name={row.name}/>
        {row.catalog && <Button className="min-h-11 w-full" variant="outline" disabled={isAdding} onClick={()=>onAdd(row.id,row.name)}>Enregistrer dans mes recettes</Button>}</div>
    </li>)}</ul>}
    {catalogQuery.hasNextPage && <Button className="min-h-11" variant="outline" disabled={catalogQuery.isFetchingNextPage} onClick={()=>void catalogQuery.fetchNextPage()}>Voir d’autres recettes du catalogue</Button>}
  </section>;
}
