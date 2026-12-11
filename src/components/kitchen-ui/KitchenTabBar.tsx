import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { BookOpen, House, Refrigerator, ShoppingBasket, Sparkles, type LucideIcon } from 'lucide-react';
import type { NavigationItem } from '@/components/navigation/NavigationHub';
import { isNavigationActive } from '@/lib/routineRoutes';
import { cn } from '@/lib/utils';
import { spring } from './motion';

/** Nom court, icône et sens du compteur de chaque onglet, comme dans le prototype. */
const TAB_LOOK: Record<string, { label: string; icon: LucideIcon; countMeaning?: string }> = {
  today: { label: 'Aujourd’hui', icon: House },
  kitchen: { label: 'Recettes', icon: BookOpen },
  pantry: { label: 'Stock', icon: Refrigerator, countMeaning: 'à utiliser bientôt' },
  shopping: { label: 'Courses', icon: ShoppingBasket, countMeaning: 'à acheter' },
  assistant: { label: 'Assistant', icon: Sparkles },
};
const MAX_SHOWN_COUNT = 99;

function countOf(badge: NavigationItem['badge']): number {
  const count = Number(badge);
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

/** Hauteur occupée en bas de l'écran, pour que le contenu ne passe pas sous la barre. */
function useReservedHeight() {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      const rect = ref.current?.getBoundingClientRect();
      // Masquée (à partir de 900 px), la barre ne réserve rien : sa position vaudrait 0 et la réserve, tout l'écran.
      const reserved = !rect || rect.height === 0 ? 0 : Math.max(0, window.innerHeight - rect.top);
      root.style.setProperty('--mobile-nav-total-height', `${reserved}px`);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (ref.current) observer?.observe(ref.current);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      root.style.removeProperty('--mobile-nav-total-height');
    };
  }, []);
  return ref;
}

export interface KitchenTabBarProps {
  /** Les onglets principaux, avec leurs compteurs (AppNavigation). */
  items: NavigationItem[];
}

/**
 * Barre d'onglets en verre de la nouvelle interface : elle flotte au-dessus du bas de l'écran,
 * une lentille glisse sous l'onglet ouvert, les compteurs défilent quand ils changent.
 */
export function KitchenTabBar({ items }: KitchenTabBarProps) {
  const { pathname } = useLocation();
  const ref = useReservedHeight();
  return (
    // « Réduire les animations » d'iOS : la lentille, le rebond et les compteurs changent sans mouvement.
    <MotionConfig reducedMotion="user">
    <nav
      ref={ref}
      aria-label="Navigation principale"
      data-testid="kitchen-tab-bar"
      className="k-glass fixed inset-x-3 bottom-[max(14px,env(safe-area-inset-bottom))] z-40 mx-auto flex h-16 max-w-[440px] items-center rounded-[32px] border border-white/70 dark:border-white/10 p-1 font-kitchen shadow-float min-[900px]:hidden"
    >
      {items.map((item) => {
        const look = TAB_LOOK[item.id] ?? { label: item.label, icon: Sparkles };
        const Icon = look.icon;
        const active = isNavigationActive(pathname, item.path);
        const count = countOf(item.badge);
        const name = count ? `${look.label}, ${count} ${look.countMeaning ?? 'à traiter'}` : look.label;
        return (
          <Link
            key={item.id}
            to={item.path}
            aria-current={active ? 'page' : undefined}
            aria-label={name}
            className="relative flex h-full flex-1 flex-col items-center justify-center gap-[3px] rounded-[28px] outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
            {active && <motion.span layoutId="kitchen-tab-lens" transition={spring} className="absolute inset-0 rounded-[28px] bg-ink/[0.06]" />}
            <span className="relative">
              <motion.span animate={active ? { y: [0, -3, 0] } : { y: 0 }} transition={{ duration: 0.35, ease: 'easeOut' }} className="block">
                <Icon aria-hidden="true" className={cn('size-[23px]', active ? 'text-ink' : 'text-ink-3')} strokeWidth={active ? 2.3 : 1.9} />
              </motion.span>
              {count > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#ff4d2e] px-1 text-[11px] font-bold leading-none text-white ring-2 ring-elevated"
                >
                  {count > MAX_SHOWN_COUNT ? `${MAX_SHOWN_COUNT}+` : <AnimateNumber className="tabular-nums">{count}</AnimateNumber>}
                </span>
              )}
            </span>
            {/* Taille fixe, comme les onglets d'iOS : ils ne suivent pas la taille du texte. */}
            <span className={cn('relative text-[10px] font-semibold tracking-tight', active ? 'text-ink' : 'text-ink-3')}>{look.label}</span>
          </Link>
        );
      })}
    </nav>
    </MotionConfig>
  );
}
