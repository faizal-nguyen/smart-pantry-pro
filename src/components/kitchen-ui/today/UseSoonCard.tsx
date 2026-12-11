import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import type { InventoryItem } from '@/hooks/useInventory';
import { isUseSoon, sortLots, USE_SOON_DAYS } from '@/lib/stockOrder';
import { Emoji } from '../Emoji';
import { FreshChip } from '../FreshChip';
import { Pressable } from '../Pressable';
import { SectionHeader } from '../SectionHeader';
import { spring } from '../motion';
import { emojiForProduct, lotFreshness } from '../stock/stockLook';

export interface UseSoonCardProps {
  inventory: readonly InventoryItem[];
  loading: boolean;
  failed: boolean;
  now: Date;
  estimate: (lot: InventoryItem) => string | null;
  onRetry: () => void;
  onAddStock: () => void;
}

/** Au plus deux rangées de tuiles ; le reste est dans « Mon stock ». */
const TILES = 6;
const STOCK = '/pantry/inventory';
const nameOf = (lot: InventoryItem) => lot.product?.name ?? 'Produit';

/**
 * « À sauver cette semaine » (prototype validé) : le nombre de produits à utiliser vite, la fraîcheur de
 * tout le stock en une barre, puis les plus pressés, chacun ouvrant sa fiche dans « Mon stock ». Même
 * tri et même seuil que la section « À utiliser vite » de « Mon stock ».
 */
export function UseSoonCard({ inventory, loading, failed, now, estimate, onRetry, onAddStock }: UseSoonCardProps) {
  const available = inventory.filter(lot => lot.quantity > 0);
  const urgent = sortLots(available.filter(lot => isUseSoon(lot, now, estimate(lot))), 'use_first', now, estimate);
  const late = urgent.filter(lot => lotFreshness(lot, now, estimate(lot)).state === 'late').length;
  const counts = { late, soon: urgent.length - late, fresh: available.length - urgent.length };

  let body;
  if (failed) {
    body = (
      <button type="button" role="alert" onClick={onRetry}
        className="flex min-h-12 w-full items-center rounded-[18px] bg-rose px-4 py-3 text-left text-k15 font-semibold text-rose-ink outline-none focus-visible:ring-2 focus-visible:ring-ink">
        Le stock n’a pas pu être relu. Toucher pour réessayer.
      </button>
    );
  } else if (loading) {
    body = <div role="status" className="h-40 animate-pulse rounded-[22px] bg-canvas motion-reduce:animate-none"><span className="sr-only">Chargement du stock…</span></div>;
  } else if (available.length === 0) {
    body = (
      <div className="flex flex-col items-start gap-3">
        <Emoji name="basket" size={48} />
        <div>
          <p className="text-k17 font-semibold text-ink">Ton stock est vide</p>
          <p className="text-k15 text-ink-3">Ajoute ce que tu as pour voir quoi utiliser en premier.</p>
        </div>
        <Pressable onClick={onAddStock} className="flex h-11 items-center rounded-full bg-ink px-4 text-k15 font-semibold text-page">Ajouter des produits</Pressable>
      </div>
    );
  } else {
    body = <>
      <div className="flex items-end gap-3">
        {urgent.length > 0 ? <>
          <span aria-hidden="true" className="inline-flex text-[60px] font-extrabold leading-[0.85] tracking-[-0.05em] text-ink tabular-nums">
            <AnimateNumber>{urgent.length}</AnimateNumber>
          </span>
          <p className="pb-0.5 text-k15 font-medium leading-[1.25] text-ink-3">
            <span className="sr-only">{urgent.length} </span>
            {urgent.length > 1 ? 'produits à utiliser' : 'produit à utiliser'}<br />dans les {USE_SOON_DAYS} jours
          </p>
        </> : <>
          <Emoji name="check" size={48} />
          <p className="pb-1 text-k15 font-medium leading-[1.25] text-ink-3"><span className="font-semibold text-ink">Rien ne presse</span><br />Rien à utiliser dans les {USE_SOON_DAYS} jours</p>
        </>}
      </div>
      <FreshnessBar {...counts} />
      {urgent.length > 0 && (
        <ul className="mt-5 grid grid-cols-2 gap-2 min-[360px]:grid-cols-3">
          {urgent.slice(0, TILES).map((lot, index) => (
            <motion.li key={lot.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.1 + index * 0.06 }}>
              <Link to={`${STOCK}?product=${encodeURIComponent(lot.id)}`}
                className="flex h-full flex-col items-start gap-2 rounded-[22px] bg-canvas p-3 text-left outline-none transition-transform duration-150 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-ink motion-reduce:transition-none">
                <Emoji name={emojiForProduct(nameOf(lot), lot.product?.category)} size={40} />
                <span className="line-clamp-2 min-h-[2.5em] w-full text-k14 font-semibold leading-[1.25] text-ink">{nameOf(lot)}</span>
                <FreshChip freshness={lotFreshness(lot, now, estimate(lot))} className="h-6 whitespace-nowrap px-2 text-k12" />
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
    </>;
  }

  return (
    <section aria-labelledby="today-save" className="mt-9">
      <SectionHeader id="today-save" title="À sauver cette semaine" action={{ label: urgent.length > TILES ? 'Tout voir' : 'Stock', to: STOCK }} />
      <div className="mx-4 rounded-[28px] bg-elevated p-5 shadow-card">{body}</div>
    </section>
  );
}

/** La fraîcheur de tout le stock en une barre : dépassé, bientôt, frais, à proportion de chaque part. */
function FreshnessBar({ late, soon, fresh }: { late: number; soon: number; fresh: number }) {
  const parts = [
    { key: 'late', count: late, bar: 'bg-late', label: late > 1 ? 'dépassés' : 'dépassé' },
    { key: 'soon', count: soon, bar: 'bg-soon', label: 'bientôt' },
    { key: 'fresh', count: fresh, bar: 'bg-fresh/80', label: 'frais' },
  ];
  return (
    <div className="mt-5">
      <div className="flex h-3 gap-[3px] overflow-hidden" aria-hidden="true">
        {parts.filter(part => part.count > 0).map((part, index) => (
          <motion.span key={part.key} className={`${part.bar} h-full origin-left rounded-full`} style={{ flexGrow: part.count, flexBasis: 0 }}
            initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...spring, delay: 0.15 + index * 0.08 }} />
        ))}
      </div>
      <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-k13 font-medium text-ink-3">
        {parts.map(part => (
          <span key={part.key} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${part.bar}`} aria-hidden="true" />{part.count} {part.label}
          </span>
        ))}
      </p>
    </div>
  );
}
