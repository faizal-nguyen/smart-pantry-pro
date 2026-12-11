import {ReadRecipeHandler} from '../recipeDetail.js';
import type {ToolExecutionContext} from '../types.js';
test('detail preserves saved steps and source while scaling ingredients explicitly',async()=>{
  const readRecipeForUser=jest.fn(async()=>({id:'recipe',name:'Blanquette',servings:4,instructions:'1. Cuire doucement.\n2. Lier la sauce.',source_url:'https://example.com/recette',recipe_ingredients:[{ingredient_name:'Veau',quantity:1000,unit:'g'}]}));
  const ctx={userId:'owner',recommendationEngine:{readRecipeForUser}} as unknown as ToolExecutionContext;
  const result=(await new ReadRecipeHandler().execute(ctx,{recipe_id:'recipe',source:'recipes',servings:2})).result;
  expect(result).toMatchObject({base_servings:4,servings:2,ingredients:[{ingredient_name:'Veau',quantity:500}],instructions:['Cuire doucement.','Lier la sauce.'],sources:[{url:'https://example.com/recette'}]});
  expect(result.limitations).toHaveLength(1);
  expect(readRecipeForUser).toHaveBeenCalledWith(ctx,{id:'recipe',source:'recipes'});
});
test('a missing or unauthorized detail cannot become an invented recipe',async()=>{
  const ctx={recommendationEngine:{readRecipeForUser:jest.fn(async()=>{throw Error('RECIPE_NOT_FOUND');})}} as unknown as ToolExecutionContext;
  await expect(new ReadRecipeHandler().execute(ctx,{recipe_id:'unknown',source:'user_recipes'})).rejects.toThrow('RECIPE_NOT_FOUND');
});
test('a card whose steps outlast it gets its whole time, a card that covers them none (bench 2026-12-11)',async()=>{
  const tandoori={id:'recipe',name:'Poulet tandoori à la poêle',servings:2,prep_time:15,cook_time:30,rest_time:null,recipe_ingredients:[],
    instructions:JSON.stringify(['Laisser mariner au moins 30 minutes au frais.','Couvrir et cuire 20 à 25 minutes.','Laisser reposer 5 minutes.'])};
  const read=async(recipe:Record<string,unknown>)=>(await new ReadRecipeHandler().execute({recommendationEngine:{readRecipeForUser:jest.fn(async()=>recipe)}} as unknown as ToolExecutionContext,{recipe_id:'recipe',source:'recipes'})).result;
  expect((await read(tandoori)).total_time).toEqual({minutes:70,max_minutes:75,text:'1 h 10 à 1 h 15',card_minutes:45,from_steps:['30 minutes','20 à 25 minutes','5 minutes']});
  expect(await read({...tandoori,cook_time:45,rest_time:5})).not.toHaveProperty('total_time');
});
