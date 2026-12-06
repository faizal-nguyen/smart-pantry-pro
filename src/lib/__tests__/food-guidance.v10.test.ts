import {buildFoodGuidance,type FoodGuidanceLot} from '@smart/shared';
const now=new Date('2026-11-10T12:00:00Z');
const lot=(name:string,patch:Partial<FoodGuidanceLot>={}):FoodGuidanceLot=>({id:name,product_id:name,product_name:name,quantity:1,unit:'piece',created_at:'2026-11-09T12:00:00Z',...patch});
test('covers each actual stocked botanical while excluding medicinal/supplement routines and product forms',()=>{
 const result=buildFoodGuidance(['Rose de Damas','Pollen d’abeilles','Moringa — poudre Iswari','Moringa — feuilles','Bleuet — pétales François Nature','Feuilles de séné','Ashwagandha d’Inde','Rose de Jéricho','Hibiscus','Pissenlit — racine François Nature','Gingembre','Pâte ail-gingembre','Gingembre bio — poudre Nomie'].map(n=>lot(n)),{now});
 for(const name of ['Rose de Damas','Pollen d’abeilles','Moringa — poudre Iswari','Moringa — feuilles','Bleuet — pétales François Nature','Feuilles de séné','Ashwagandha d’Inde','Rose de Jéricho','Hibiscus','Pissenlit — racine François Nature'])expect(result.facts.some(f=>f.name===name)).toBe(true);
 expect(result.daily_drink?.name).toBe('Gingembre');expect(result.daily_foods).toEqual([]);
 expect(result.facts.find(f=>f.name==='Pâte ail-gingembre')).toBeUndefined();
 expect(result.facts.find(f=>f.name.includes('Pollen'))?.precautions.join()).toMatch(/allergique/);
 expect(result.facts.find(f=>f.name==='Feuilles de séné')?.limits).toMatch(/Pas une tisane quotidienne/);
 expect(result.facts.find(f=>f.name.includes('Bleuet'))?.limits).toMatch(/fruit appelé bleuet/);
 expect(result.uncovered_product_count).toBe(1);
});
test('past dates, conservation notes and old produce remain visible as facts but never become daily picks',()=>{
 const input=[lot('Carotte',{expiry_date:'2026-11-01'}),lot('Lentilles',{notes:'Conservation à vérifier. Donnée privée.'}),lot('Gingembre',{created_at:'2026-09-01T00:00:00Z'}),lot('Radis noir',{quantity:0})];
 const result=buildFoodGuidance(input,{now});
 expect(result.daily_foods).toEqual([]);expect(result.daily_drink).toBeNull();expect(result.facts).toHaveLength(3);
 expect(result.facts.find(f=>f.name==='Carotte')?.stock_state).toBe('past_date');
 expect(JSON.stringify(result)).not.toContain('Donnée privée');
});
test('daily picks use only actual compatible lots, keep quantities uncertain and do not mutate input',()=>{
 const input=[lot('Carotte',{quantity:500,unit:'g',quantity_quality:'estimated'}),lot('Lentilles'),lot('Pois chiches'),lot('Gingembre')],before=JSON.stringify(input);
 const excluded=new Set(['Carotte','Gingembre']);const result=buildFoodGuidance(input,{now,dailyExcludedIds:excluded});
 expect(result.daily_drink).toBeNull();expect(result.daily_foods.every(f=>!excluded.has(f.id))).toBe(true);
 expect(result.facts.find(f=>f.id==='Carotte')?.checks.join()).toMatch(/estimée/);
 expect(JSON.stringify(input)).toBe(before);expect(JSON.stringify(result)).not.toContain('dailyExcludedIds');
});
test('seasons follow the Paris date; fresh food and missing seasonal ideas stay distinct',()=>{
 const input=['Tomate','Carotte','Potimarron','Oignons nouveaux'].map(name=>lot(name,{created_at:'2026-11-29T12:00:00Z'}));
 const winter=buildFoodGuidance(input,{now:new Date('2026-11-30T23:30:00Z')});
 expect(winter.seasonal_calendar.find(r=>r.name==='Tomate')?.months).not.toContain(12);
 expect(winter.facts.find(f=>f.name==='Carotte')?.season_months).toContain(1);
 expect(winter.date).toBe('2026-12-01');expect(winter.season).toBe('Hiver');
 expect(winter.seasonal_in_stock.map(f=>f.name)).toEqual(['Carotte','Potimarron']);
 expect(winter.facts.find(f=>f.name==='Oignons nouveaux')?.season).toBe('not_documented');
 expect(winter.seasonal_ideas.every(i=>!input.some(l=>l.product_name===i.name))).toBe(true);
 const summer=buildFoodGuidance(input.map(l=>({...l,created_at:'2026-06-30T12:00:00Z'})),{now:new Date('2026-07-01T12:00:00Z')});expect(summer.seasonal_in_stock.map(f=>f.name)).toContain('Tomate');
});
test('the same day is stable, the next day rotates known alternatives, and an empty stock does not invent an infusion',()=>{
 const rows=[lot('Carotte'),lot('Endive'),lot('Potimarron'),lot('Lentilles'),lot('Pois chiches')];
 const first=buildFoodGuidance(rows,{now});expect(buildFoodGuidance(rows,{now})).toEqual(first);
 expect(buildFoodGuidance(rows,{now:new Date('2026-11-11T12:00:00Z')}).daily_foods.map(f=>f.name)).not.toEqual(first.daily_foods.map(f=>f.name));
 const empty=buildFoodGuidance([],{now});expect(empty.daily_foods).toEqual([]);expect(empty.daily_drink).toBeNull();
 expect(empty.facts).toEqual([]);expect(empty.seasonal_ideas.length).toBeGreaterThan(0);
});

// Home fix 2026-12-06 (iPhone): « Mieux manger aujourd’hui » showed the same thing every day. With one
// seasonal product in stock, the first food now turns among every eligible fruit and vegetable; the
// ideas to discover turn through the month's list, three a day.
describe('the daily rotation',()=>{
 const on=(date:string)=>new Date(`${date}T11:00:00Z`);
 const fresh=(name:string,date:string)=>lot(name,{created_at:`${date}T08:00:00Z`,expiry_date:'2026-12-31'});
 test('one seasonal product and two others: two days in a row lead with different foods',()=>{
  // December: only the carrot is in season; tomato and aubergine are in stock all the same.
  const stock=(date:string)=>['Carotte','Tomate','Aubergine'].map(name=>fresh(name,date));
  const leads=['2026-12-06','2026-12-07','2026-12-08'].map(date=>buildFoodGuidance(stock(date),{now:on(date)}).daily_foods[0]?.name);
  expect(new Set(leads).size).toBe(3);
  expect(leads[1]).not.toBe(leads[0]);
 });
 test('two seasonal products or more: the lead stays among them',()=>{
  const stock=(date:string)=>['Carotte','Poireau','Tomate'].map(name=>fresh(name,date));
  const leads=['2026-12-06','2026-12-07','2026-12-08','2026-12-09'].map(date=>buildFoodGuidance(stock(date),{now:on(date)}).daily_foods[0]?.name);
  expect(new Set(leads)).toEqual(new Set(['Carotte','Poireau']));
 });
 test('a single eligible food stays the same: nothing is invented',()=>{
  const leads=['2026-12-06','2026-12-07'].map(date=>buildFoodGuidance([fresh('Carotte',date)],{now:on(date)}).daily_foods.map(f=>f.name));
  expect(leads).toEqual([['Carotte'],['Carotte']]);
 });
 test('the ideas to discover change each day, three at a time, never a food in stock',()=>{
  const week=['2026-12-06','2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map(date=>buildFoodGuidance([fresh('Carotte',date)],{now:on(date)}).seasonal_ideas.map(i=>i.name));
  for(const ideas of week){expect(ideas).toHaveLength(3);expect(ideas).not.toContain('Carotte');}
  expect(week[1]).not.toEqual(week[0]);
  expect(new Set(week.flat()).size).toBeGreaterThan(9);
  // The same day, the same ideas.
  expect(buildFoodGuidance([fresh('Carotte','2026-12-06')],{now:new Date('2026-12-06T21:00:00Z')}).seasonal_ideas.map(i=>i.name)).toEqual(week[0]);
 });
});
