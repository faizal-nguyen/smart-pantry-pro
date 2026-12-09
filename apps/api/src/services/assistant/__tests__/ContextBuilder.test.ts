import { ContextBuilder, CONTEXT_BUILDER_LIMITS } from '../ContextBuilder.js';
import { MemoryService } from '../MemoryService.js';
import { emptyNutritionProfile } from '@smart/shared';
import { memory, policy, summary, message, session, USER, CONV } from '../__fixtures__/memory.js';
const profile = (share:boolean) => ({ profile:{ user_id:USER, version:2, schema_version:1 as const, origin:'explicit' as const, updated_at:null,
  settings:{ ...emptyNutritionProfile(),consent:true,shareWithAssistant:share,allergies:['lait'] } },legacyServerPresent:false });
function stub(share=false) {
  const service = { readPolicySafe:jest.fn(async()=>policy({ shareProfile:share })),
    modelMemories:jest.fn(async()=>[memory()]), modelArtifacts:jest.fn(async()=>({ messages:[message()],summary:summary(),session:[session()],privateTerms:[] })) };
  return { service, builder:new ContextBuilder(service as unknown as MemoryService,async()=>profile(share)) };
}
test('unknown permissions yield no stored data', async()=>{
  const {service,builder}=stub();service.readPolicySafe.mockResolvedValueOnce(null);
  expect((await builder.build(USER,CONV)).combinedText).toBe('');expect(service.modelMemories).not.toHaveBeenCalled();
});
test('allowed complementary memory, recent history, summary and current meal keep references',async()=>{
  const {builder}=stub();const block=await builder.build(USER,CONV);
  expect(block.combinedText).toContain('plats épicés');expect(block.combinedText).toContain('soupe');expect(block.combinedText).toContain('Ce soir');
  expect(block.references).toEqual([{ id:memory().id,version:1,destination:'memory',source:'user_explicit' }]);
  expect(block.combinedText).not.toContain('"allergies"');expect(block.shareProfileWithModel).toBe(false);
});
test('only explicitly shared canonical profile enters context and primes its constraints',async()=>{
  const block=await stub(true).builder.build(USER,CONV);
  expect(block.combinedText).toContain('"allergies":["lait"]');expect(block.combinedText).toContain('Le profil confirmé prime');
});
test('failed canonical read cannot silently authorize another profile path',async()=>{
  const {service}=stub(true);const builder=new ContextBuilder(service as unknown as MemoryService,async()=>{throw new Error('offline');});
  expect((await builder.build(USER,CONV)).combinedText).toBe('');
});
test('limits are requested after shared filtering and the model budget remains bounded',async()=>{
  const {service,builder}=stub();service.modelMemories.mockResolvedValueOnce([memory({ content:'x'.repeat(20000) })]);
  const block=await builder.build(USER,CONV);
  expect(service.modelMemories).toHaveBeenCalledWith(USER,policy(),8);
  expect(block.tokenEstimate).toBeLessThanOrEqual(CONTEXT_BUILDER_LIMITS.maxTokensEstimate);
});

describe('the latest exchanges are never the ones cut (audit 2026-11-04)',()=>{
  const long=(i:number)=>message({ id:'m'+i,role:i%2 ? 'assistant' : 'user',content:'Message '+i+' '+'x'.repeat(380) });
  test('a long thread drops its oldest messages and keeps the last reply whole',async()=>{
    const {service,builder}=stub();
    service.modelArtifacts.mockResolvedValueOnce({ messages:Array.from({length:30},(_,i)=>long(i)),summary:null,session:[session()],privateTerms:[] });
    const block=await builder.build(USER,CONV);
    expect(block.combinedText).toContain('Message 29 '+'x'.repeat(380));
    expect(block.combinedText).toContain('Ce soir');
    expect(block.combinedText).not.toContain('Message 0 ');
    expect(block.combinedText.length).toBeLessThanOrEqual(CONTEXT_BUILDER_LIMITS.maxTokensEstimate*4);
    expect(block.combinedText.indexOf('Échanges autorisés')).toBeGreaterThan(block.combinedText.indexOf('Souvenirs confirmés'));
  });
  test('the last reply is kept up to 2000 characters, older ones up to 600 (blind spots 2026-12-08, relance.04)',async()=>{
    const {service,builder}=stub();
    const recipe='Étape 1. '+'a'.repeat(700)+' 3. Sale seulement à la fin.';
    service.modelArtifacts.mockResolvedValueOnce({ messages:[message({ id:'old',role:'assistant',content:'Ancienne '+'b'.repeat(700)+' FIN_ANCIENNE' }),
      message({ id:'q',role:'user',content:'Et ce soir ?' }),message({ id:'last',role:'assistant',content:recipe })],summary:null,session:[],privateTerms:[] });
    const block=await builder.build(USER,CONV);
    expect(block.combinedText).toContain('3. Sale seulement à la fin.');
    expect(block.combinedText).not.toContain('FIN_ANCIENNE');
  });
  test('a full profile, eight memories and a summary still leave room for the last reply and the question (iPhone 2026-12-09, kéfir)',async()=>{
    const {service,builder}=stub(true);
    // A profile near its 2 400-character limit, eight long memories and a summary filled the 8 000-character budget:
    // the 1 000-character reply of the strongest model was dropped whole, so neither the model nor the repeat guard saw it.
    service.modelMemories.mockResolvedValueOnce(Array.from({length:8},(_,i)=>memory({ id:'mem'+i,content:'Souvenir '+i+' '+'s'.repeat(460) })));
    const reply='Je prendrais du lait ribot nature. '+'r'.repeat(950)+' FIN_REPONSE';
    service.modelArtifacts.mockResolvedValueOnce({ messages:[message({ id:'q1',content:'Kéfir ou lait ribot ?' }),message({ id:'a1',role:'assistant',content:reply }),
      message({ id:'q2',content:'Bienfait pour la santé ?' })],summary:summary({ summary:'Résumé '+'z'.repeat(1190) }),session:[session()],privateTerms:[] });
    const heavy={ ...profile(true) };heavy.profile.settings={ ...heavy.profile.settings,dislikes:Array.from({length:60},(_,i)=>'ingrédient-'+i) } as typeof heavy.profile.settings;
    const builder2=new ContextBuilder(service as unknown as MemoryService,async()=>heavy);
    const block=await builder2.build(USER,CONV);
    expect(block.combinedText).toContain('"allergies":["lait"]');
    expect(block.recentMessagesText).toContain('FIN_REPONSE');
    expect(block.recentMessagesText).toContain('user: Bienfait pour la santé ?');
    expect(block.combinedText).toContain('FIN_REPONSE');
    expect(block.combinedText.length).toBeLessThanOrEqual(CONTEXT_BUILDER_LIMITS.maxTokensEstimate*4);
  });
  test('messages the summary covers are not repeated, the others are all there',async()=>{
    const {service,builder}=stub();
    service.modelArtifacts.mockResolvedValueOnce({ messages:Array.from({length:14},(_,i)=>message({ id:'m'+i,content:'Échange '+i })),
      summary:summary({ covered_message_ids:Array.from({length:8},(_,i)=>'m'+i) }),session:[],privateTerms:[] });
    const block=await builder.build(USER,CONV);
    expect(block.recentMessagesText).not.toContain('Échange 7');
    for (let i=8;i<14;i+=1) expect(block.recentMessagesText).toContain('Échange '+i);
    expect(service.modelArtifacts).toHaveBeenCalledWith(USER,policy(),CONV,100);
  });
});
