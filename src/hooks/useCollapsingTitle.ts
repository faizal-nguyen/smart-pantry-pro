import { useEffect, useState, type RefObject } from 'react';

/** What the navigation bar shows: the page title once its large title has gone under the bar. */
export interface CollapsingTitle { title: string; collapsed: boolean; scrolled: boolean }

const AT_TOP: CollapsingTitle = { title: '', collapsed: false, scrolled: false };
/** Marks the top of the scrolling content (AppNavigation), so the bar knows when content passes under it. */
const SCROLL_EDGE_ATTRIBUTE = 'data-scroll-edge';

/** A page may give the bar a shorter title than its large title, through `data-bar-title` on its h1. */
export function barTitle(heading: HTMLElement | null): string {
  if (!heading) return '';
  return (heading.dataset.barTitle ?? heading.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** True when the element has scrolled up under the bar, not when it is still below the visible area. */
export function isUnderBar(entry: Pick<IntersectionObserverEntry, 'isIntersecting' | 'boundingClientRect' | 'rootBounds'>, barHeight: number): boolean {
  return !entry.isIntersecting && entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? barHeight);
}

/**
 * iOS large title (adapt 2026-12-07): the page's own h1 is its large title. When it slides under the
 * bar, the bar shows the title inline; as soon as any content passes under the bar, the bar takes its
 * material. Follows the first h1 of the content as pages load or replace it.
 */
export function useCollapsingTitle(barRef: RefObject<HTMLElement>, contentId: string, routeKey: string): CollapsingTitle {
  const [state, setState] = useState<CollapsingTitle>(AT_TOP);
  useEffect(() => {
    const content = document.getElementById(contentId), bar = barRef.current;
    if (!content || !bar || typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const barHeight = Math.round(bar.getBoundingClientRect().height);
    const options: IntersectionObserverInit = { rootMargin: `-${barHeight}px 0px 0px 0px`, threshold: 0 };
    const update = (patch: Partial<CollapsingTitle>) => setState(previous => {
      const next = { ...previous, ...patch };
      return next.title === previous.title && next.collapsed === previous.collapsed && next.scrolled === previous.scrolled ? previous : next;
    });
    let heading: HTMLElement | null = null;
    const titleObserver = new IntersectionObserver(([entry]) => { if (entry) update({ collapsed: isUnderBar(entry, barHeight), title: barTitle(heading) }); }, options);
    const edgeObserver = new IntersectionObserver(([entry]) => { if (entry) update({ scrolled: isUnderBar(entry, barHeight) }); }, options);
    const edge = content.querySelector<HTMLElement>(`[${SCROLL_EDGE_ATTRIBUTE}]`);
    if (edge) edgeObserver.observe(edge);
    const follow = () => {
      const next = content.querySelector('h1');
      if (next !== heading) {
        if (heading) titleObserver.unobserve(heading);
        heading = next;
        if (heading) titleObserver.observe(heading);
        else update({ title: '', collapsed: false });
      }
      update({ title: barTitle(heading) });
    };
    follow();
    const contentObserver = new MutationObserver(follow);
    contentObserver.observe(content, { childList: true, subtree: true, characterData: true });
    return () => { titleObserver.disconnect(); edgeObserver.disconnect(); contentObserver.disconnect(); setState(AT_TOP); };
  }, [barRef, contentId, routeKey]);
  return state;
}
