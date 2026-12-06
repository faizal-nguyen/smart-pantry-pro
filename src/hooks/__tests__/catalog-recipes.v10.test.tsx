// One read for the queued catalogue recipes, mapped like an opened catalogue recipe (recipe fix 2026-12-06).
import type { ReactNode } from 'react';
import { renderHook,waitFor } from '@testing-library/react';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { useCatalogRecipes } from '../useCatalogRecipes';
const A='00000000-0000-4000-8000-000000000001';
let mockOwner=A;
jest.mock('@/hooks/useAuthenticatedUser',()=>({ useAuthenticatedUser:()=>({ id:mockOwner }) }));
const mockReads:{ table:string;column:string;ids:string[] }[]=[];
let mockResult:{ data:unknown;error:unknown }={ data:[],error:null };
jest.mock('@/integrations/supabase/client',()=>({ supabase:{ from:(table:string)=>{
  const read={ table,column:'',ids:[] as string[] };
  const query={ select:()=>query,in:(column:string,ids:string[])=>{ read.column=column;read.ids=ids;return query; },abortSignal:async()=>{ mockReads.push(read);return mockResult; } };
  return query;
} } }));
const wrapper=({ children }:{ children:ReactNode })=><QueryClientProvider client={new QueryClient({ defaultOptions:{ queries:{ retry:false } } })}>{children}</QueryClientProvider>;
beforeEach(()=>{ mockReads.length=0;mockResult={ data:[],error:null };mockOwner=A; });

test('no queued catalogue recipe, no read',async()=>{
  const { result }=renderHook(()=>useCatalogRecipes([]),{ wrapper });
  expect(result.current.isLoading).toBe(false);
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(mockReads).toEqual([]);
});
test('the queued ids are read once, without duplicates, and mapped as catalogue recipes',async()=>{
  mockResult={ data:[{ id:'cat-1',title:'Riz simple',photo_url:'https://images.example/riz.jpg',prep_time:5,cook_time:15,rest_time:null,servings:2,tags:['riz'],instructions:'Cuire.',ingredients_json:[{ name:'Riz',amount:'100',unit:'g' }],created_at:'2026-10-01T00:00:00Z',updated_at:'2026-10-01T00:00:00Z' }],error:null };
  const { result }=renderHook(()=>useCatalogRecipes(['cat-2','cat-1','cat-2']),{ wrapper });
  await waitFor(()=>expect(result.current.isSuccess).toBe(true));
  expect(mockReads).toEqual([{ table:'recipes_catalog',column:'id',ids:['cat-1','cat-2'] }]);
  expect(result.current.data).toEqual([expect.objectContaining({ id:'cat-1',source:'recipes_catalog',canonicalId:'cat-1',name:'Riz simple',image_url:'https://images.example/riz.jpg',prep_time:5,cook_time:15,user_id:null })]);
});
test('a failed read is reported with a message for the person, not the raw error',async()=>{
  mockResult={ data:null,error:{ message:'permission denied for table recipes_catalog' } };
  const { result }=renderHook(()=>useCatalogRecipes(['cat-1']),{ wrapper });
  await waitFor(()=>expect(result.current.isError).toBe(true));
  expect(result.current.error?.message).toBe('Les recettes du catalogue ne peuvent pas être lues.');
});
test('removing one recipe from the queue keeps the cards already read while the new list loads',async()=>{
  mockResult={ data:[{ id:'cat-1',title:'Riz simple',created_at:'2026-10-01T00:00:00Z',updated_at:'2026-10-01T00:00:00Z' },{ id:'cat-2',title:'Dal',created_at:'2026-10-01T00:00:00Z',updated_at:'2026-10-01T00:00:00Z' }],error:null };
  const { result,rerender }=renderHook(({ ids }:{ ids:string[] })=>useCatalogRecipes(ids),{ wrapper,initialProps:{ ids:['cat-1','cat-2'] } });
  await waitFor(()=>expect(result.current.isSuccess).toBe(true));
  rerender({ ids:['cat-1'] });
  expect(result.current.isLoading).toBe(false);
  expect(result.current.data?.map(recipe=>recipe.name)).toEqual(['Riz simple','Dal']);
  await waitFor(()=>expect(mockReads[mockReads.length-1]?.ids).toEqual(['cat-1']));
});
test('a recipe added to the queue waits for its read rather than showing the previous list',async()=>{
  mockResult={ data:[{ id:'cat-1',title:'Riz simple',created_at:'2026-10-01T00:00:00Z',updated_at:'2026-10-01T00:00:00Z' }],error:null };
  const { result,rerender }=renderHook(({ ids }:{ ids:string[] })=>useCatalogRecipes(ids),{ wrapper,initialProps:{ ids:['cat-1'] } });
  await waitFor(()=>expect(result.current.isSuccess).toBe(true));
  rerender({ ids:['cat-1','cat-3'] });
  expect(result.current.isLoading).toBe(true);
  expect(result.current.data).toBeUndefined();
});
test('another account never starts from the previous account’s list',async()=>{
  mockResult={ data:[{ id:'cat-1',title:'Riz simple',created_at:'2026-10-01T00:00:00Z',updated_at:'2026-10-01T00:00:00Z' }],error:null };
  const { result,rerender }=renderHook(({ ids }:{ ids:string[] })=>useCatalogRecipes(ids),{ wrapper,initialProps:{ ids:['cat-1'] } });
  await waitFor(()=>expect(result.current.isSuccess).toBe(true));
  mockOwner='00000000-0000-4000-8000-000000000002';
  rerender({ ids:['cat-1'] });
  expect(result.current.isLoading).toBe(true);
  expect(result.current.data).toBeUndefined();
});
