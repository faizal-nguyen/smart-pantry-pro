import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { NavigationItem } from './NavigationHub';
import { isNavigationActive } from '@/lib/routineRoutes';
interface Props {
  navigationConfig: { mainNavigation:NavigationItem[]; specialNavigation:NavigationItem[]; allNavigation:NavigationItem[] };
}
/** What each count means, read by VoiceOver with the tab name. */
const COUNT_MEANING: Record<string, string> = { pantry:'à utiliser bientôt', shopping:'à acheter' };
const MAX_SHOWN_COUNT = 99;
const tabCount = (badge: NavigationItem['badge']) => { const count = Number(badge); return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0; };

/**
 * iOS tab bar (adapt 2026-12-07): 49 pt of tabs above the home indicator, the current tab marked by
 * the tint alone, counts shown as badges. Links, so each tab can open in a new tab or be copied.
 */
export default function MobileNavigation({ navigationConfig }: Props) {
  const location = useLocation(), ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const measure = () => document.documentElement.style.setProperty('--mobile-nav-total-height',`${ref.current?.getBoundingClientRect().height ?? 0}px`);
    measure(); const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (ref.current) observer?.observe(ref.current);
    window.addEventListener('resize',measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize',measure); document.documentElement.style.removeProperty('--mobile-nav-total-height'); };
  },[]);
  return <nav ref={ref} aria-label="Navigation principale" data-testid="mobile-bottom-nav" className="kitchen-bottom-nav">
    <ul className="kitchen-tab-list">
      {navigationConfig.mainNavigation.map(item => {
        const active = isNavigationActive(location.pathname,item.path), Icon = item.icon;
        const label = item.id === 'pantry' ? 'Stock' : item.label, count = tabCount(item.badge);
        const meaning = COUNT_MEANING[item.id] ?? 'à traiter';
        return <li key={item.id}>
          <Link to={item.path} className="kitchen-tab" aria-current={active ? 'page' : undefined} aria-label={count ? `${label}, ${count} ${meaning}` : undefined}>
            <span className="kitchen-tab-icon">
              <Icon aria-hidden="true" strokeWidth={active ? 2.25 : 1.75} />
              {count > 0 && <span className="kitchen-tab-badge" aria-hidden="true">{count > MAX_SHOWN_COUNT ? `${MAX_SHOWN_COUNT}+` : count}</span>}
            </span>
            <span className="kitchen-tab-label">{label}</span>
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
