import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { APP_LOCALE, calendarWeekStart, formatDate, produceReview } from '@smart/shared';
import QuickStockDialog from '@/components/inventory/QuickStockDialog';
import DailyFoodGuidance from '@/components/recipes/DailyFoodGuidance';
import { MealContextSheet } from '@/components/recipes/MealContextPanel';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import { useDayMealContext } from '@/hooks/useDayMealContext';
import { useInventory } from '@/hooks/useInventory';
import { useNutritionProfile } from '@/hooks/useNutritionProfile';
import { useRememberDailyPick } from '@/hooks/useRememberDailyPick';
import { useRoutineMealIdeas } from '@/hooks/useRoutineMealIdeas';
import { useRoutinePreferences } from '@/hooks/useRoutinePreferences';
import { useShoppingList } from '@/hooks/useShoppingList';
import { useWeeklyMenu, useWeeklyMenuRead, type MenuMealType } from '@/hooks/useWeeklyMenu';
import { cookingStarted, sortOpenCookings } from '@/lib/cookingResume';
import { describeMeal } from '@/lib/mealContext';
import { dailyPickKey } from '@/lib/dailyPick';
import { shiftMenuWeek, upcomingMenuDays } from '@/lib/menuWeek';
import { useOwnedValue } from '@/lib/ownedStorage';
import { todayIndex, tonightMeal } from '@/lib/tonightMeal';
import { CookingSessionSchema, abandonCookingSession, restoreCookingSession, type CookingSession } from '@/services/cookingSessions';
import type { RecommendedRecipeView, SuggestRecommendationsInput } from '@/services/recommendationsApi';
import { readShareCapture } from '@/services/shareCaptures';
import { Emoji } from '../Emoji';
import { LargeTitle } from '../LargeTitle';
import { useLotEstimates } from '../stock/useLotEstimates';
import { IdeasCarousel } from './IdeasCarousel';
import { EmptyTonight, PickTonight, PlannedTonight, TonightSkeleton } from './Tonight';
import { FailureNotice, IntroCard, LazyDetails, ResumeBanner, TodayChecks, type ResumeAction } from './TodayExtras';
import { UpcomingDays } from './UpcomingDays';
import { UseSoonCard } from './UseSoonCard';
import { MEAL_BADGE, MEAL_EMOJI, nameKey } from './todayLook';

/** Combien de temps les menus peuvent tarder avant que l'idée du jour s'affiche ; un repas prévu la remplace. */
const MENU_WAIT_MS = 2_500;
const IDEAS = 8;

/**
 * Le nouvel « Aujourd'hui » (refonte, prototype validé du 2026-12-08), derrière l'interrupteur : la
 * reprise, le repas du moment en grand (prévu, sinon l'idée du jour), ce qui lui manque, le stock à
 * sauver, les prochains jours, les idées avec le stock, puis ce qui reste à vérifier. Mêmes données et
 * mêmes garde-fous que l'accueil actuel (KitchenDashboard).
 */
export default function TodayScreen() {
  const user = useAuthenticatedUser(), now = useCalendarNow();
  const stock = useInventory(), shopping = useShoppingList(), preferences = useRoutinePreferences(), profile = useNutritionProfile();
  const { estimate } = useLotEstimates(stock.inventory);
  const week = calendarWeekStart(now)!, menu = useWeeklyMenu(week);
  // Les jours à venir débordent sur la semaine suivante près du week-end : elle n'est lue qu'alors.
  const reachesNextWeek = upcomingMenuDays(now).some(day => day.week !== week);
  const nextMenu = useWeeklyMenuRead(shiftMenuWeek(week, 1), reachesNextWeek);

  const [context, setContext] = useDayMealContext(user.id, now);
  const [mealOpen, setMealOpen] = useState(false);
  const mealOpener = useRef<HTMLButtonElement>(null), tonightRegion = useRef<HTMLElement>(null), ideasHeading = useRef<HTMLHeadingElement>(null);
  const mealDefaults = profile.error ? undefined : { minutes: profile.data?.profile.settings.usualTimeMinutes, servings: profile.data?.profile.settings.usualServings };
  const input: SuggestRecommendationsInput = {
    goal: 'tonight', mealType: context.occasion as 'lunch' | 'dinner' | 'snack', craving: context.craving as SuggestRecommendationsInput['craving'],
    ...(context.minutes ? { timeLimitMinutes: Number(context.minutes) } : {}), ...(context.query ? { query: context.query } : {}),
    ...(context.servings ? { servings: Number(context.servings) } : {}),
  };
  const mealType: MenuMealType = input.mealType ?? 'dinner';
  const ideas = useRoutineMealIdeas(input, now, true);

  // Les menus attendent un peu ; un repas prévu remplacera l'idée du jour.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!menu.isLoading) return undefined;
    const timer = window.setTimeout(() => setWaited(true), MENU_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [menu.isLoading]);
  const planned = menu.data ? tonightMeal(menu.data.entries, todayIndex(now), mealType) : null;

  const pick = ideas.data?.daily_pick ?? null;
  // Gardée seulement quand elle est montrée, comme l'interface actuelle : un repas prévu prend sa place.
  useRememberDailyPick(ideas.owner, now, planned ? null : pick);
  // Les plats faisables d'abord, puis ceux auxquels il manque peu, chacun par score.
  const ranked = useMemo(() => {
    if (!ideas.data) return [];
    const byScore = (list: RecommendedRecipeView[]) => [...list].sort((a, b) => b.score_total - a.score_total);
    return [...byScore(ideas.data.cookable_now), ...byScore(ideas.data.almost_cookable)];
  }, [ideas.data]);
  const lead = planned ? null : pick ?? ranked[0] ?? null;
  const shownId = planned?.reference?.id ?? lead?.reference.id ?? null;
  const carousel = useMemo(() => {
    const seen = new Set<string>();
    return [...(pick ? [pick] : []), ...ranked].filter(idea => {
      const key = dailyPickKey(idea);
      if (seen.has(key) || idea.reference.id === shownId) return false;
      seen.add(key);
      return true;
    }).slice(0, IDEAS);
  }, [pick, ranked, shownId]);

  const listKeys = useMemo(() => new Set(shopping.shoppingList.filter(item => !item.is_purchased && item.product?.name).map(item => nameKey(item.product!.name))), [shopping.shoppingList]);
  const refreshShopping = () => { void shopping.refetch().catch(() => undefined); };

  const [saved, , sessionsError] = useOwnedValue<CookingSession[]>(user.id, 'cooking-sessions', []);
  const sessions = (Array.isArray(saved) ? saved : []).map(item => CookingSessionSchema.safeParse(item))
    .filter((parsed): parsed is { success: true; data: CookingSession } => parsed.success).map(parsed => parsed.data);
  const { lead: active, stale } = sortOpenCookings(sessions, user.id, now);
  const [abandoned, setAbandoned] = useState<CookingSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abandon = (id: string) => { setError(null); try { setAbandoned(abandonCookingSession(user.id, id)); } catch (failure) { setError((failure as Error).message); } };
  const undoAbandon = () => { if (!abandoned) return; setError(null); try { restoreCookingSession(user.id, abandoned); setAbandoned(null); } catch (failure) { setError((failure as Error).message); } };
  const checks = [...stale, ...(abandoned && !stale.some(item => item.id === abandoned.id) ? [abandoned] : [])];

  let share = null;
  try { share = readShareCapture(user.id); } catch { /* Capture illisible gardée : la page du partage dit l'erreur. */ }
  const produceChecks = stock.loading || stock.error ? 0 : stock.inventory.filter(item => produceReview(item, now)).length;
  const bought = shopping.getPurchasedCount();
  const next: ResumeAction | null = active
    ? { title: `Reprendre ${active.name}`, emoji: 'cooking', path: `/kitchen/cooking/${active.id}`, cta: 'Reprendre',
      detail: [active.state === 'pending' ? 'Une confirmation reste à vérifier' : `Étape ${active.step + 1} · ${active.servings} ${active.servings === 1 ? 'portion' : 'portions'}`, cookingStarted(active.created_at, now)].filter(Boolean).join(' · ') }
    : shopping.pendingTransfer || bought > 0
      ? { title: 'Tes achats attendent leur rangement', emoji: 'basket', path: '/shopping/list', cta: 'Ranger',
        detail: shopping.pendingTransfer ? 'Un rangement reste à confirmer.' : `${bought} ${bought === 1 ? 'produit coché' : 'produits cochés'}.` }
      : null;
  const failures = [menu.isError && 'tes menus', stock.error && 'ton stock', shopping.error && 'tes courses', sessionsError && 'tes cuisines en cours'].filter((item): item is string => typeof item === 'string');
  const retryReads = () => { void menu.refetch(); void stock.refetch(); refreshShopping(); };

  const [add, setAdd] = useState(false), [saving, setSaving] = useState(false);
  const advance = async (introduction: 'stock' | 'recipe' | 'done' | 'skipped') => {
    if (saving) return;
    setSaving(true); setError(null);
    try { await preferences.update({ introduction }); } catch (failure) { setError((failure as Error).message); } finally { setSaving(false); }
  };
  const intro = preferences.data?.introduction;
  const showOtherIdeas = () => {
    const heading = ideasHeading.current;
    if (!heading) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    heading.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    heading.focus({ preventScroll: true });
  };

  const { details } = describeMeal(context, mealDefaults);
  const badge = (
    <button ref={mealOpener} type="button" aria-haspopup="dialog" aria-expanded={mealOpen} onClick={() => setMealOpen(true)}
      className="k-glass-dark absolute left-4 top-4 z-10 flex h-10 max-w-[calc(100%-6rem)] items-center gap-1.5 rounded-full pl-2 pr-3 text-k14 font-semibold text-white outline-none transition-transform duration-150 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none">
      <Emoji name={MEAL_EMOJI[mealType]} size={20} />
      <span className="truncate">{[MEAL_BADGE[mealType], ...details].join(' · ')}</span>
      <span className="sr-only">, modifier le repas</span>
      <ChevronDown className="size-4 shrink-0 opacity-80" strokeWidth={2.6} aria-hidden="true" />
    </button>
  );
  const shared = { badge, owner: user.id, mealType, listKeys, onShoppingChanged: refreshShopping, onOtherIdeas: showOtherIdeas };
  let tonight;
  if (menu.isLoading && !waited) tonight = <TonightSkeleton label="Chargement de ton repas…" />;
  else if (planned) tonight = <PlannedTonight key={planned.mealId ?? planned.entry.id} planned={planned} {...shared} />;
  else if (ideas.isLoading) tonight = <TonightSkeleton label="Chargement des idées…" />;
  // La clé repart de zéro quand la recette change : « Ajouté » ou « Ouverture… » ne passent pas à la suivante.
  else if (lead) tonight = <PickTonight key={dailyPickKey(lead)} pick={lead} chosen={lead === pick} {...shared} />;
  else tonight = <EmptyTonight badge={badge} failed={ideas.isError} onRetry={() => void ideas.refetch()} onAddStock={() => setAdd(true)} onOtherIdeas={showOtherIdeas} />;

  const dateLabel = formatDate(now, 'weekdayDayMonth');
  return (
    <div className="mx-auto w-full max-w-[640px] pb-10 font-kitchen text-ink">
      <LargeTitle title="Aujourd’hui" kicker={dateLabel.charAt(0).toLocaleUpperCase(APP_LOCALE) + dateLabel.slice(1)} />
      {next && <ResumeBanner next={next} />}
      <FailureNotice failures={failures} onRetry={menu.isError || stock.error || shopping.error ? retryReads : undefined} />
      {error && <p role="alert" className="mx-4 mb-4 rounded-[18px] bg-rose px-4 py-3 text-k15 font-semibold text-rose-ink">{error}</p>}

      <section ref={tonightRegion} tabIndex={-1} aria-label={MEAL_BADGE[mealType]} className="px-4 outline-none">{tonight}</section>

      <UseSoonCard inventory={stock.inventory} loading={stock.loading} failed={!!stock.error} now={now} estimate={estimate}
        onRetry={() => void stock.refetch()} onAddStock={() => setAdd(true)} />
      <UpcomingDays owner={user.id} now={now} mealType={mealType} menu={menu} nextMenu={reachesNextWeek ? nextMenu : undefined} />
      <IdeasCarousel ref={ideasHeading} owner={ideas.owner ?? undefined} ideas={carousel} loading={ideas.isLoading} failed={ideas.isError} onRetry={() => void ideas.refetch()} />

      <TodayChecks sharePending={!!share && !['saved', 'captured'].includes(share.status)} produceCount={produceChecks}
        cookings={checks.map(item => ({ id: item.id, name: item.name, started: cookingStarted(item.created_at, now), abandoned: item.id === abandoned?.id }))}
        onAbandon={abandon} onUndo={undoAbandon} />
      <LazyDetails title="Mieux manger aujourd’hui"><DailyFoodGuidance now={now} heading={false} /></LazyDetails>
      {intro && !['done', 'skipped'].includes(intro) && <IntroCard saving={saving} onAddStock={() => setAdd(true)} onAdvance={step => void advance(step)} />}

      <MealContextSheet value={context} onChange={setContext} open={mealOpen} onOpenChange={setMealOpen} opener={mealOpener} fallbackFocus={tonightRegion} defaults={mealDefaults} />
      <QuickStockDialog firstUse presentation="sheet" open={add} onOpenChange={setAdd} onSaved={() => { void advance('recipe'); void stock.refetch(); setAdd(false); }} />
    </div>
  );
}
