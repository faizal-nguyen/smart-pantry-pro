import { readShareCapture } from '@/services/shareCaptures';
import { lazy, Suspense, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import KitchenWeekPreview from '@/components/meal-planning/KitchenWeekPreview';
import { formatDate, calendarWeekStart, produceReview } from '@smart/shared';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useInventory } from '@/hooks/useInventory';
import { useShoppingList } from '@/hooks/useShoppingList';
import { useRoutinePreferences } from '@/hooks/useRoutinePreferences';
import { useWeeklyMenu, useWeeklyMenuRead } from '@/hooks/useWeeklyMenu';
import { shiftMenuWeek, upcomingMenuDays } from '@/lib/menuWeek';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import { useOwnedValue } from '@/lib/ownedStorage';
import { CookingSessionSchema, abandonCookingSession, restoreCookingSession, type CookingSession } from '@/services/cookingSessions';
import { cookingStarted, sortOpenCookings } from '@/lib/cookingResume';
import { Button } from '@/components/ui/button';
import QuickStockDialog from '@/components/inventory/QuickStockDialog';
import type { SuggestRecommendationsInput } from '@/services/recommendationsApi';
import { MealContextPrompt, MealContextSheet } from '@/components/recipes/MealContextPanel';
import { useDayMealContext } from '@/hooks/useDayMealContext';
import { useCulinaryDesign } from '@/contexts/CulinaryDesignContext';
import { useNutritionProfile } from '@/hooks/useNutritionProfile';
import DailyFoodGuidance from '@/components/recipes/DailyFoodGuidance';
import ResumeCard, { type ResumeAction } from '@/components/kitchen/today/ResumeCard';
import TodayAlert from '@/components/kitchen/today/TodayAlert';
import TonightBlock from '@/components/kitchen/today/TonightBlock';
import UseSoonStrip from '@/components/kitchen/today/UseSoonStrip';
import ToCheckFold from '@/components/kitchen/today/ToCheckFold';
import CookingCheck from '@/components/kitchen/today/CookingCheck';
import LazyFold from '@/components/kitchen/today/LazyFold';
import { useUiV2 } from '@/hooks/useUiVersion';

const TodayScreen = lazy(() => import('@/components/kitchen-ui/today/TodayScreen'));

/** « Aujourd'hui » : la nouvelle interface quand elle est activée (refonte, derrière l'interrupteur), l'actuelle sinon. */
export default function KitchenDashboard() {
  const isUiV2 = useUiV2();
  if (isUiV2) return <Suspense fallback={<p role="status" className="px-4 pt-6 text-k15 text-ink-3">Chargement…</p>}><TodayScreen /></Suspense>;
  return <KitchenDashboardCurrent />;
}

/**
 * The home (PRP V11-06, section 8): resume, one alert, the meal of tonight (planned, else suggested) with
 * the settings of its ideas, kept for the day,
 * the week on a computer, the stock to use soon, then what is left to check and the advice, folded.
 */
function KitchenDashboardCurrent() {
  const user = useAuthenticatedUser(), stock = useInventory(), shopping = useShoppingList(), preferences = useRoutinePreferences(), now = useCalendarNow();
  const week = calendarWeekStart(now)!, menu = useWeeklyMenu(week);
  // The days to come run on into next week near the weekend: it is read then, and only then.
  const reachesNextWeek = upcomingMenuDays(now).some(day => day.week !== week), nextMenu = useWeeklyMenuRead(shiftMenuWeek(week,1),reachesNextWeek);
  const [saved,,sessionsError] = useOwnedValue<CookingSession[]>(user.id,'cooking-sessions',[]);
  const design=useCulinaryDesign();
  const profile=useNutritionProfile();
  const [context,setContext]=useDayMealContext(user.id,now);
  const [mealOpen,setMealOpen]=useState(false), mealOpener=useRef<HTMLButtonElement>(null), tonightRegion=useRef<HTMLElement>(null);
  const mealDefaults=profile.error ? undefined : { minutes:profile.data?.profile.settings.usualTimeMinutes,servings:profile.data?.profile.settings.usualServings };
  const [add,setAdd] = useState(false), [error,setError] = useState<string|null>(null), [saving,setSaving] = useState(false);
  const input:SuggestRecommendationsInput = { goal:'tonight',...(context.minutes ? { timeLimitMinutes:Number(context.minutes) } : {}),mealType:context.occasion as 'lunch'|'dinner'|'snack',...(context.query ? { query:context.query } : {}),...(context.servings ? { servings:Number(context.servings) } : {}),craving:context.craving as SuggestRecommendationsInput['craving'] };
  let share = null;
  try { share = readShareCapture(user.id); } catch { /* Retain corrupt capture; opening the capture page displays the error. */ }
  const sessions = (Array.isArray(saved) ? saved : []).map(item => CookingSessionSchema.safeParse(item)).filter((parsed):parsed is { success:true;data:CookingSession } => parsed.success).map(parsed => parsed.data);
  const { lead:active, stale } = sortOpenCookings(sessions,user.id,now);
  // The abandon from « À vérifier », kept for its undo while the page stays open.
  const [abandoned,setAbandoned] = useState<CookingSession|null>(null);
  const abandon = (id:string) => { setError(null); try { setAbandoned(abandonCookingSession(user.id,id)); } catch (failure) { setError((failure as Error).message); } };
  const undoAbandon = () => { if (!abandoned) return; setError(null); try { restoreCookingSession(user.id,abandoned); setAbandoned(null); } catch (failure) { setError((failure as Error).message); } };
  const checks = [...stale,...(abandoned && !stale.some(item => item.id===abandoned.id) ? [abandoned] : [])];
  const produceChecks=stock.loading || stock.error ? [] : stock.inventory.filter(item=>produceReview(item,now));
  const bought = shopping.getPurchasedCount();
  const next: ResumeAction | null = active ? { title:`Reprendre ${active.name}`,detail:[active.state==='pending' ? 'Une confirmation reste à vérifier' : `Étape ${active.step+1} · ${active.servings} ${active.servings===1 ? 'portion' : 'portions'}`,cookingStarted(active.created_at,now)].filter(Boolean).join(' · '),path:`/kitchen/cooking/${active.id}`,cta:'Reprendre ma cuisine' }
    : shopping.pendingTransfer || bought>0 ? { title:'Tes achats attendent leur rangement',detail:shopping.pendingTransfer ? 'Un rangement reste à confirmer.' : `${bought} ${bought===1 ? 'produit coché' : 'produits cochés'}.`,path:'/shopping/list',cta:'Ranger mes achats' }
    : null;
  const failures = [menu.isError && 'tes menus', stock.error && 'ton stock', shopping.error && 'tes courses', sessionsError && 'tes cuisines en cours'].filter((item): item is string => typeof item === 'string');
  const retryReads = () => { void menu.refetch(); void stock.refetch(); void shopping.refetch().catch(() => undefined); };
  const advance = async (introduction:'stock'|'recipe'|'done'|'skipped') => { if (saving) return; setSaving(true); setError(null); try { await preferences.update({ introduction }); } catch (failure) { setError((failure as Error).message); } finally { setSaving(false); } };
  const intro = preferences.data?.introduction;
  const mealType = input.mealType ?? 'dinner';
  return <div className="culinary-page kitchen-today" data-culinary-view={design}>
    <header className="kitchen-today-heading">
      {/* Adapt 2026-12-07: on the phone, the tab's name as an iOS large title; the computer keeps the question. */}
      <h1 className="culinary-title" data-bar-title="Aujourd’hui"><span className="max-[899px]:hidden">Qu’est-ce qu’on cuisine {context.occasion==='lunch' ? 'ce midi' : context.occasion==='snack' ? 'pour une pause' : 'ce soir'} ?</span><span className="min-[900px]:hidden">Aujourd’hui</span></h1>
      <p className="kitchen-date">{formatDate(now, 'weekdayDayMonth')}</p>
    </header>
    {next && <ResumeCard next={next} />}
    <TodayAlert failures={failures} onRetry={menu.isError || stock.error || shopping.error ? retryReads : undefined} />
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <div className="kitchen-today-grid">
      <TonightBlock menu={menu} now={now} mealType={mealType} input={input} owner={user.id} onAddStock={()=>setAdd(true)} quiet={!!next} regionRef={tonightRegion} settings={<MealContextPrompt ref={mealOpener} value={context} defaults={mealDefaults} open={mealOpen} onOpen={()=>setMealOpen(true)} />} />
      <KitchenWeekPreview now={now} mealType={mealType} menu={menu} nextMenu={reachesNextWeek ? nextMenu : undefined} />
    </div>
    <UseSoonStrip inventory={stock.inventory} loading={stock.loading} failed={!!stock.error} now={now} />
    <ToCheckFold sharePending={!!share && !['saved','captured'].includes(share.status)} produceCount={produceChecks.length} cookingCount={stale.length}
      cookings={checks.length ? checks.map(item => <CookingCheck key={item.id} id={item.id} name={item.name} started={cookingStarted(item.created_at,now)} abandoned={item.id===abandoned?.id} onAbandon={() => abandon(item.id)} onUndo={undoAbandon} />) : undefined} />
    <LazyFold heading summary="Mieux manger aujourd’hui"><DailyFoodGuidance now={now} heading={false} /></LazyFold>
    {intro && !['done','skipped'].includes(intro) && <details className="kitchen-onboarding"><summary>Prendre tes repères</summary><div><p className="text-sm text-muted-foreground">Ajoute quelques ingrédients, puis choisis un repas. Ton profil peut attendre.</p><div className="flex flex-wrap gap-2"><Button className="min-h-11" onClick={()=>setAdd(true)}>Ajouter des ingrédients</Button><Button variant="outline" className="min-h-11" asChild><Link to="/kitchen/recipes">Choisir une recette</Link></Button><Button variant="ghost" className="min-h-11" disabled={saving} onClick={()=>void advance('skipped')}>Passer l’introduction</Button><Button variant="ghost" className="min-h-11" disabled={saving} onClick={()=>void advance('done')}>J’ai pris mes repères</Button></div></div></details>}
    <MealContextSheet value={context} onChange={setContext} open={mealOpen} onOpenChange={setMealOpen} opener={mealOpener} fallbackFocus={tonightRegion} defaults={mealDefaults} />
    <QuickStockDialog firstUse presentation="sheet" open={add} onOpenChange={setAdd} onSaved={() => { void advance('recipe'); void stock.refetch(); setAdd(false); }} />
  </div>;
}
