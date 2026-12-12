import { lazy, Suspense, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { useNavCounts } from '@/hooks/useNavCounts';

// Refonte 2026-12-08 : la barre d'onglets (Motion et Motion+) se charge à part, pour ne pas alourdir le premier chargement.
const KitchenTabBar = lazy(() => import('@/components/kitchen-ui/KitchenTabBar').then(module => ({ default: module.KitchenTabBar })));
import RoutineHeader from './RoutineHeader';
import { useNavigationConfig } from './NavigationHub';
import { isImmersiveRoute } from '@/lib/taskHelp';

/** Shared culinary shell. CSS owns the single navigation breakpoint. */
export function AppNavigation({ children, user }: { children: React.ReactNode; user: User }) {
  const navigationConfig = useNavigationConfig();
  // Refonte 2026-12-10 : le mode cuisine prend tout l'écran ; il ouvre l'aide lui-même.
  const { pathname } = useLocation();
  const immersive = isImmersiveRoute(pathname);
  const { expiringSoonCount: toConsumeCount, shoppingOpenCount: shoppingCount } = useNavCounts(user.id);
  const navigationConfigWithBadges = useMemo(() => {
    // Use object spreading to preserve React component references (icons)
    const mainNavigation = navigationConfig.mainNavigation.map(item => {
      if (item.id === 'pantry') {
        const badgeVal = toConsumeCount > 0 ? toConsumeCount : undefined;
        return {
          ...item,
          badge: badgeVal,
          subItems: (item.subItems || []).map(s =>
            s.id === 'pantry-alerts' ? { ...s, badge: badgeVal } : s
          )
        };
      }
      if (item.id === 'shopping') {
        const badgeVal = shoppingCount > 0 ? shoppingCount : undefined;
        return {
          ...item,
          badge: badgeVal,
          subItems: (item.subItems || []).map(s =>
            s.id === 'shopping-list' ? { ...s, badge: badgeVal } : s
          )
        };
      }
      return item;
    });

    return {
      mainNavigation,
      specialNavigation: navigationConfig.specialNavigation || [],
      allNavigation: [...mainNavigation, ...(navigationConfig.specialNavigation || [])]
    };
  }, [navigationConfig, toConsumeCount, shoppingCount]);

  return <div data-testid="app-navigation" className="kitchen-shell min-h-screen bg-background text-foreground flex flex-col">
    <a href="#kitchen-content" className="kitchen-skip-link">Aller au contenu</a>
    <RoutineHeader navigationConfig={navigationConfigWithBadges} hidden={immersive} />
    {!immersive && <Suspense fallback={null}><KitchenTabBar items={navigationConfigWithBadges.mainNavigation.filter(item => item.isMainSection)} /></Suspense>}
    <main id="kitchen-content" tabIndex={-1} className="kitchen-main flex-1 min-w-0"><span data-scroll-edge="" aria-hidden="true" className="kitchen-scroll-edge" />{children}</main>
  </div>;
}
export default AppNavigation;
