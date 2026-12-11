import { useEffect, useMemo, useRef, useState } from 'react';
import { noonOf, useCalendarToday } from '@/hooks/useCalendarToday';
import { useWasteLog } from '@/hooks/useWasteLog';
import { wasteSummary, WASTE_WINDOW_DAYS, type WasteEvent, type WastePeriod } from '@/lib/wasteSummary';
import { ConfirmSheet } from '../ConfirmSheet';
import { SectionHeader } from '../SectionHeader';
import { EmptyMeasures, MeasuresError, MeasuresLoading } from './InsightsParts';
import { eventDay, undatedLabel } from './insightsModel';
import { LossBreakdown, LossTotal, PeriodSwitch } from './LossParts';
import { HISTORY_PAGE, LossHistory } from './LossHistory';

const DELETE_FAILED = 'La déclaration n’a pas pu être supprimée. Réessaie.';

/**
 * Les pertes déclarées : des comptes de déclarations sur une période bornée, un coût seulement quand il est
 * connu, et le journal lui-même, dont la suppression ne recrédite jamais le stock (PRP V11-06 E1b).
 */
export function LossesSection({ onSettled }: { onSettled?: () => void }) {
  const { status, events, retry, remove } = useWasteLog();
  useEffect(() => { if (status !== 'loading') onSettled?.(); }, [status, onSettled]);
  const today = useCalendarToday();
  const [period, setPeriod] = useState<WastePeriod>('last30');
  const [shown, setShown] = useState(HISTORY_PAGE);
  const summary = useMemo(() => wasteSummary(events, period, noonOf(today)), [events, period, today]);
  /** Depuis le début : sans perte récente, dit s'il y a vraiment des pertes plus anciennes à voir. */
  const allTime = useMemo(() => wasteSummary(events, 'all', noonOf(today)), [events, today]);
  const switchRef = useRef<HTMLDivElement>(null);
  const [focusAllTime, setFocusAllTime] = useState(false);
  // « Voir depuis le début » disparaît sous le doigt : le focus passe au segment qu'il vient de choisir.
  useEffect(() => {
    if (!focusAllTime) return;
    setFocusAllTime(false);
    switchRef.current?.querySelector<HTMLElement>('[data-period="all"]')?.focus();
  }, [focusAllTime]);

  /** La déclaration visée ; elle reste après la fermeture, pour que la feuille garde son texte en sortant. */
  const [target, setTarget] = useState<WasteEvent | null>(null);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  /** Lu par VoiceOver après une suppression : le focus, lui, va au titre. */
  const [announce, setAnnounce] = useState('');
  const sectionTitle = useRef<HTMLHeadingElement>(null);
  const historyTitle = useRef<HTMLHeadingElement>(null);
  /** La ligne dont la corbeille a ouvert la feuille ; vide après une suppression, la ligne ayant disparu. */
  const opener = useRef<string | null>(null);
  const focusAfter = useRef<HTMLElement | null>(null);

  const ask = (event: WasteEvent) => {
    opener.current = event.id;
    focusAfter.current = null;
    setAnnounce('');
    setDeleteError(null);
    setTarget(event);
    setAsking(true);
  };

  // La feuille reste ouverte pendant la suppression : un échec s'y affiche, et on peut réessayer.
  const confirmDelete = async () => {
    if (!target || !asking || deleting) return;
    // Supprimer la dernière déclaration retire l'historique : le focus va alors au titre de la section.
    const wasLast = events.length === 1;
    setDeleting(true);
    setDeleteError(null);
    try {
      await remove(target.id);
      opener.current = null;
      focusAfter.current = wasLast ? sectionTitle.current : historyTitle.current;
      setAnnounce('Déclaration supprimée.');
      setAsking(false);
    } catch {
      setDeleteError(DELETE_FAILED);
    } finally {
      setDeleting(false);
    }
  };

  /** Après une suppression, le titre de l'historique (ou de la section) ; après « Annuler », la corbeille. */
  const focusOnClose = () => {
    const after = focusAfter.current;
    focusAfter.current = null;
    // Si la relecture a échoué entre-temps, l'historique a disparu : le titre de la section reste.
    if (after) return after.isConnected ? after : sectionTitle.current;
    return opener.current ? document.querySelector<HTMLElement>(`[data-loss="${opener.current}"]`) : null;
  };

  let body: React.ReactNode;
  if (status === 'loading') body = <MeasuresLoading label="Chargement de tes pertes…" shapes={['h-[190px]', 'h-[150px]']} />;
  else if (status === 'error') body = <MeasuresError text="Impossible de lire tes pertes pour le moment." onRetry={() => { void retry(); }} />;
  else if (events.length === 0) {
    body = (
      <EmptyMeasures emoji="wastebasket" title="Aucune perte déclarée pour l’instant"
        text="Quand tu jettes un produit depuis ton stock, la perte apparaît ici."
        action={{ label: 'Déclarer depuis mon stock', to: '/pantry/inventory' }} />
    );
  } else {
    body = (
      <>
        <PeriodSwitch ref={switchRef} period={period} onChange={setPeriod} />
        {summary.count === 0 && period === 'last30' ? (
          allTime.count > 0 ? (
            <EmptyMeasures emoji="sparkles" title={`Aucune perte sur les ${WASTE_WINDOW_DAYS} derniers jours`}
              text="Les déclarations plus anciennes restent comptées depuis le début."
              action={{ label: 'Voir depuis le début', onClick: () => { setPeriod('all'); setFocusAllTime(true); } }} />
          ) : (
            <EmptyMeasures emoji="calendar" title={`Aucune perte sur les ${WASTE_WINDOW_DAYS} derniers jours`}
              text={`${undatedLabel(allTime.undatedCount)} ${allTime.undatedCount > 1 ? 'Elles restent' : 'Elle reste'} dans l’historique.`} />
          )
        ) : (
          <>
            <LossTotal period={period} summary={summary} />
            <LossBreakdown summary={summary} />
          </>
        )}
        <LossHistory ref={historyTitle} events={events} shown={shown}
          onShowMore={() => setShown(count => count + HISTORY_PAGE)} onDelete={ask} />
      </>
    );
  }

  return (
    <section id="pertes" aria-labelledby="insights-losses" className="mt-8 scroll-mt-20">
      <SectionHeader ref={sectionTitle} id="insights-losses" title="Pertes déclarées" />
      {body}
      <p role="status" className="sr-only">{announce}</p>
      <ConfirmSheet
        open={asking}
        onOpenChange={open => { if (!open) { setAsking(false); setDeleteError(null); } }}
        title="Supprimer cette déclaration ?"
        text={`${target ? `« ${target.product_name} », ${eventDay(target)}. ` : ''}Elle disparaît du journal des pertes et de ces chiffres. Le stock n’est pas recrédité.`}
        confirmLabel="Supprimer"
        pendingLabel="Suppression…"
        danger
        pending={deleting}
        error={deleteError}
        onConfirm={() => { void confirmDelete(); }}
        focusOnClose={focusOnClose}
      />
    </section>
  );
}
