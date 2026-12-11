import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimateNumber } from 'motion-plus/react';
import { ChevronRight, RefreshCw } from 'lucide-react';
import type { ReceiptLine, ReceiptScan, StockCommandResult } from '@smart/shared';
import { checkReasons, receiptAmount, receiptDay } from '@/components/shopping/receipt/receiptFormat';
import type { ShoppingItem } from '@/hooks/useShoppingList';
import type { useReceiptReview } from '@/hooks/useReceiptReview';
import { needsCheck, rowName, rowUnit, type ReviewLine } from '@/lib/receiptMatching';
import { formatShoppingQuantity } from '@/lib/shoppingChanges';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { LargeTitle } from '../LargeTitle';
import { Pressable } from '../Pressable';
import { emojiForProduct } from '../stock/stockLook';
import { ReceiptLineSheet } from './ReceiptLineSheet';

interface ReceiptReviewPanelProps {
  scan: ReceiptScan;
  rows: ShoppingItem[];
  review: ReturnType<typeof useReceiptReview>;
  onApplied: (result: StockCommandResult) => void;
}

interface Section {
  id: string;
  title: string;
  emoji: string | null;
  items: ReviewLine[];
  note?: (line: ReviewLine) => string | undefined;
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

/**
 * Le ticket rapproché de la liste, par groupes : cochés, achat partiel (le reste reste à acheter), ajoutés
 * hors liste, écartés, et ce que le ticket ne nomme pas. Une ligne s'ouvre dans une feuille pour la
 * corriger ; un seul bouton applique le tout (reconcile_receipt), annulable ensuite depuis Courses.
 */
export function ReceiptReviewPanel({ scan, rows, review, onApplied }: ReceiptReviewPanelProps) {
  const { lines, groups, sending, outcome, error } = review;
  const [editing, setEditing] = useState<number | null>(null);
  // La dernière ligne ouverte reste rendue pendant que la feuille se referme (animation de sortie).
  const [shown, setShown] = useState<number | null>(null);
  const openLine = (index: number) => { setShown(index); setEditing(index); };
  // Une ligne écartée ou rapprochée change de section : le focus la suit dans sa nouvelle place.
  const refocusLine = (event: Event) => {
    const row = document.querySelector<HTMLElement>(`[data-receipt-line="${shown}"]`);
    if (!row) return;
    event.preventDefault();
    row.focus();
  };
  const kept = lines.filter(line => line.target.kind !== 'skip').length;
  const locked = sending || outcome === 'unconfirmed' || outcome === 'applied';
  const rowOf = (line: ReviewLine) => (line.target.kind === 'list' ? rows.find(row => line.target.kind === 'list' && row.id === line.target.shoppingId) : undefined);
  const partialNote = (line: ReviewLine) => {
    const row = rowOf(line);
    const bought = row ? groups.bought.get(row.id) : null;
    if (!row || bought === null || bought === undefined) return undefined;
    const unit = rowUnit(row) ?? '';
    return `${formatShoppingQuantity(bought)} ${unit} sur ${formatShoppingQuantity(Number(row.quantity))} ${unit} : le reste reste à acheter.`;
  };
  const sections: Section[] = [
    { id: 'receipt-checked', title: 'Cochés sur ta liste', emoji: 'check', items: groups.checked },
    { id: 'receipt-partial', title: 'Achat partiel', emoji: 'package', items: groups.partial, note: partialNote },
    { id: 'receipt-added', title: 'Ajoutés comme achetés', emoji: 'basket', items: groups.added, note: () => 'Absent de ta liste : ajouté comme acheté.' },
    { id: 'receipt-skipped', title: 'Écartés', emoji: null, items: groups.skipped, note: () => 'Ni coché, ni rangé.' },
  ];
  // Quitté pendant l'envoi : le ticket est appliqué, mais personne n'est ramené vers Courses.
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const submit = async () => {
    const result = await review.send();
    if (result && mounted.current) onApplied(result);
  };

  const head = [scan.store ?? 'Magasin non lu', receiptDay(scan.purchased_on), receiptAmount(scan.total, scan.currency)].filter(Boolean).join(' · ');
  const onList = groups.checked.length + groups.partial.length;
  const summary = [
    onList > 0 && `${plural(onList, 'coché', 'cochés')} sur ta liste`,
    groups.added.length > 0 && plural(groups.added.length, 'ajouté', 'ajoutés'),
    groups.skipped.length > 0 && plural(groups.skipped.length, 'écarté', 'écartés'),
  ].filter(Boolean).join(' · ');
  const shownLine = shown === null ? null : lines.find(line => line.index === shown) ?? null;

  return (
    <div className="pb-44">
      <LargeTitle title={plural(scan.lines.length, 'article lu', 'articles lus')} kicker={head} />
      {summary && <p className="-mt-1 px-5 text-k15 text-ink-3">{summary}. Touche une ligne pour la corriger.</p>}

      {scan.possible_duplicate && (
        <div role="alert" className="mx-4 mt-5 rounded-[24px] bg-amber p-5">
          <p className="text-k15 font-semibold text-amber-ink">
            Un ticket du même magasin, du même jour et du même total a déjà été rapproché le {receiptDay(scan.possible_duplicate.applied_at)}.
          </p>
          <label className="mt-2 flex min-h-11 items-center gap-3 text-k15 font-semibold text-ink">
            <input type="checkbox" className="size-6 accent-ink" checked={review.duplicateConfirmed} disabled={locked}
              onChange={event => review.confirmDuplicate(event.target.checked)} />
            C’est un autre ticket
          </label>
        </div>
      )}

      {sections.map(section => section.items.length > 0 && (
        <section key={section.id} aria-labelledby={section.id} className="mt-7 px-4">
          <h2 id={section.id} className={cn('flex items-center gap-2 px-1 pb-2.5 text-k20 font-bold tracking-[-0.02em]', section.emoji ? 'text-ink' : 'text-ink-3')}>
            {section.emoji && <Emoji name={section.emoji} size={24} />}
            {section.title}
            <span className="text-k16 font-semibold tabular-nums text-ink-3">{section.items.length}</span>
          </h2>
          <ul className={cn('overflow-hidden rounded-[24px]', section.emoji ? 'bg-elevated shadow-card ring-1 ring-line' : 'bg-canvas')}>
            {section.items.map(line => (
              <ReviewRow key={line.index} line={line} read={scan.lines[line.index]} note={section.note?.(line)} onOpen={() => openLine(line.index)} />
            ))}
          </ul>
        </section>
      ))}

      {groups.remaining.length > 0 && (
        <section aria-labelledby="receipt-remaining" className="mt-7 px-4">
          <h2 id="receipt-remaining" className="flex items-center gap-2 px-1 pb-2.5 text-k20 font-bold tracking-[-0.02em] text-ink">
            <Emoji name="cart" size={24} />
            Restent à acheter
            <span className="text-k16 font-semibold tabular-nums text-ink-3">{groups.remaining.length}</span>
          </h2>
          <ul className="overflow-hidden rounded-[24px] bg-canvas">
            {groups.remaining.map(row => (
              <li key={row.id} className="flex min-h-[52px] items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
                <Emoji name={emojiForProduct(rowName(row), row.product?.category)} size={24} />
                <span className="min-w-0 flex-1 truncate text-k15 font-medium text-ink-2">{rowName(row) || 'Produit'}</span>
                <span className="shrink-0 text-k14 tabular-nums text-ink-3">{formatShoppingQuantity(Number(row.quantity))} {rowUnit(row) ?? ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-7 px-5 text-k13 text-ink-3">Un seul envoi, que tu pourras annuler depuis Courses. Tu rangeras ensuite tes achats dans le stock.</p>

      <div className="fixed inset-x-4 z-40 mx-auto max-w-[560px]" style={{ bottom: 'calc(var(--mobile-nav-total-height, 0px) + max(14px, env(safe-area-inset-bottom)))' }}>
        {error && (
          <div role="alert" className={cn('mb-2 rounded-[22px] p-4 shadow-float', outcome === 'unconfirmed' ? 'bg-amber' : 'bg-rose')}>
            <p className={cn('text-k14 font-semibold', outcome === 'unconfirmed' ? 'text-amber-ink' : 'text-rose-ink')}>{error}</p>
            {outcome === 'unconfirmed' && (
              <Pressable onClick={() => { if (!sending) void submit(); }} aria-disabled={sending}
                className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">
                <RefreshCw className="size-4" aria-hidden="true" /> Renvoyer
              </Pressable>
            )}
            {outcome === 'applied' && (
              <Link to="/shopping/list" className="mt-3 inline-flex h-11 items-center rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Voir mes courses</Link>
            )}
          </div>
        )}
        {outcome !== 'applied' && outcome !== 'unconfirmed' && (
          <Pressable onClick={() => { if (!sending) void submit(); }} disabled={!kept} aria-disabled={sending}
            className="flex h-14 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-ink px-4 text-k16 font-bold text-page shadow-float disabled:opacity-40 max-[359px]:text-k15">
            <span className="max-[359px]:hidden"><Emoji name="check" size={22} /></span>
            {sending ? 'Rapprochement en cours…' : (
              <>
                <span aria-hidden="true" className="inline-flex items-baseline gap-[0.3em]">
                  Rapprocher <AnimateNumber className="tabular-nums">{kept}</AnimateNumber> {kept > 1 ? 'achats' : 'achat'} de ma liste
                </span>
                <span className="sr-only">Rapprocher {kept} {kept > 1 ? 'achats' : 'achat'} de ma liste</span>
              </>
            )}
          </Pressable>
        )}
      </div>

      {shownLine && (
        <ReceiptLineSheet open={editing !== null} onOpenChange={value => { if (!value) setEditing(null); }} line={shownLine} read={scan.lines[shownLine.index]} rows={rows}
          check={needsCheck(shownLine, scan.lines[shownLine.index])} disabled={locked} onCloseAutoFocus={refocusLine}
          onEdit={change => review.editLine(shownLine.index, change)} onTarget={target => review.setTarget(shownLine.index, target)} />
      )}
    </div>
  );
}

function ReviewRow({ line, read, note, onOpen }: { line: ReviewLine; read: ReceiptLine; note?: string; onOpen: () => void }) {
  const name = line.name || read.raw_text;
  const why = needsCheck(line, read) ? checkReasons(line, read) : [];
  const amount = line.target.kind === 'skip' ? null : [`${line.quantity} ${line.unit}`.trim(), line.price.trim() && `${line.price} €`].filter(Boolean).join(' · ');
  return (
    <li className="border-b border-line last:border-0">
      <button type="button" onClick={onOpen} data-receipt-line={line.index}
        aria-label={[name, amount, note, why.length ? `à vérifier : ${why.join(', ')}` : null].filter(Boolean).join(', ')}
        className="flex min-h-[68px] w-full items-center gap-3.5 px-3.5 py-3 text-left outline-none hover:bg-canvas/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink">
        <span className={cn('grid size-11 shrink-0 place-items-center rounded-[14px] bg-canvas', line.target.kind === 'skip' && 'opacity-50')}>
          <Emoji name={emojiForProduct(name)} size={30} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-k16 font-semibold', line.target.kind === 'skip' ? 'text-ink-3' : 'text-ink')}>{name}</span>
          {(amount || why.length > 0) && (
            <span className="block truncate text-k13 tabular-nums text-ink-3">
              {/* Sur un écran étroit, « À vérifier » passe sous le nom pour lui laisser la largeur. */}
              {why.length > 0 && <span className="font-semibold text-amber-ink min-[380px]:hidden">À vérifier{amount ? ' · ' : ''}</span>}
              {amount}
            </span>
          )}
          {note && <span className="block text-k13 text-ink-3">{note}</span>}
        </span>
        {why.length > 0 && <span className="shrink-0 rounded-full bg-amber px-2.5 py-1 text-k12 font-bold text-amber-ink max-[379px]:hidden">À vérifier</span>}
        <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden="true" />
      </button>
    </li>
  );
}
