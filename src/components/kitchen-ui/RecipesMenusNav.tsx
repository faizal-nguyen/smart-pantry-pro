import { Link } from 'react-router-dom';

export interface RecipesMenusNavProps {
  /** La page ouverte : marquée, les autres sont des liens. */
  current: 'recipes' | 'menus';
}

const PAGES = [
  { key: 'recipes', label: 'Recettes', to: '/kitchen/recipes' },
  { key: 'menus', label: 'Menus', to: '/kitchen/meal-planning' },
] as const;

/**
 * Les menus vivent dans Recettes (audit 2026-11-07) : un sélecteur discret au-dessus du titre. Le lien
 * mesure 36 px de haut ; sa zone de toucher déborde de 4 px de chaque côté, soit 44 px.
 */
export function RecipesMenusNav({ current }: RecipesMenusNavProps) {
  return (
    <nav aria-label="Recettes et menus" className="px-4 pt-2">
      <div className="inline-flex rounded-full bg-canvas p-1">
        {PAGES.map(page => page.key === current ? (
          <span key={page.key} aria-current="page" className="inline-flex h-9 items-center rounded-full bg-elevated px-4 text-k14 font-bold text-ink shadow-card">{page.label}</span>
        ) : (
          <Link key={page.key} to={page.to} className="relative inline-flex h-9 items-center rounded-full px-4 text-k14 font-semibold text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']">{page.label}</Link>
        ))}
      </div>
    </nav>
  );
}
