import { AnimatePresence, motion } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { formatDateTime, type RecipeEvaluation } from '@smart/shared';
import { cn } from '@/lib/utils';
import { Pressable } from '../Pressable';
import { StockRing } from '../StockRing';
import { spring } from '../motion';
import { capitalized, namesLine, stockCoverage } from '../today/todayLook';
import { missingLine } from './recipeLook';

export interface RecipeStockCardProps {
  evaluation?: RecipeEvaluation;
  loading: boolean;
  refreshing: boolean;
  error: Error | null;
  onRetry: () => unknown;
  validServings: boolean;
  servings: number | undefined;
  /** Les manquants peuvent partir aux courses (portions de base connues, quantités lisibles). */
  canAdd: boolean;
  /** Le nombre d'ingrédients que l'ajout enverra. */
  addCount: number;
  adding: boolean;
  /** Les manquants sont partis aux courses pour ces portions : la carte le confirme. */
  added: boolean;
  onAdd: () => void;
}

const card = 'mt-6 rounded-[26px] bg-canvas p-4';

/**
 * Ce que ton stock couvre pour la recette (prototype validé) : l'anneau « 7 sur 8 en stock », ce qui
 * manque et le bouton qui l'ajoute aux courses. Sous la carte, les contraintes de ton profil et le détail
 * de la vérification, tels que l'ancien écran les donnait : rien de l'évaluation n'est caché.
 */
export function RecipeStockCard(props: RecipeStockCardProps) {
  const { evaluation, loading, refreshing, error, onRetry, validServings } = props;
  if (!validServings) {
    return <p role="status" className={cn(card, 'text-k15 text-ink-2')}>Choisis entre 1 et 100 portions pour vérifier ton stock et la fiche.</p>;
  }
  if (error) {
    return (
      <div role="alert" className={cn(card, 'space-y-3')}>
        <p className="text-k16 font-semibold text-ink">{error.message}</p>
        <p className="text-k14 text-ink-3">Stock et contraintes ne peuvent pas être confirmés pour le moment.</p>
        <Pressable onClick={() => void onRetry()} className="h-11 rounded-full bg-elevated px-4 text-k15 font-semibold text-ink shadow-card">
          Réessayer la vérification
        </Pressable>
      </div>
    );
  }
  if (loading || refreshing || !evaluation) {
    return (
      <div role="status" className={cn(card, 'flex items-center gap-4')}>
        <div className="size-[52px] shrink-0 animate-pulse rounded-full bg-elevated motion-reduce:animate-none" aria-hidden="true" />
        <p className="text-k15 text-ink-2">Vérification de ton profil, des ingrédients et de ton stock…</p>
      </div>
    );
  }
  return <StockSummary {...props} evaluation={evaluation} />;
}

function StockSummary({ evaluation, canAdd, addCount, adding, added, onAdd }: RecipeStockCardProps & { evaluation: RecipeEvaluation }) {
  const { availability, constraints } = evaluation;
  const coverage = stockCoverage(availability);
  const names = [...new Set((coverage?.toBuy ?? []).map(item => item.ingredient_name.trim()).filter(Boolean))];
  const title = coverage ? `${coverage.have} sur ${coverage.total} en stock`
    : availability.status === 'available' ? 'Tout est dans ton stock' : availability.status === 'missing' ? 'Des ingrédients manquent' : 'Stock à vérifier';
  const detail = added ? (names.length === 1 ? `${capitalized(names[0])} dans tes courses` : 'Manquants ajoutés à tes courses')
    : names.length ? (names.length === 1 ? `Manque : ${names[0]}` : `Manquent : ${namesLine(names)}`)
      : availability.status === 'available' ? `Pour ${evaluation.servings ?? '—'} portions`
        : availability.missing.length ? 'Quantités à vérifier dans ton stock' : 'À vérifier avant de cuisiner';

  return (
    <section aria-label="Vérification de la recette" className="mt-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 rounded-[26px] bg-canvas p-4">
        {coverage ? (
          <div className="relative grid shrink-0 place-items-center" aria-hidden="true">
            <StockRing have={coverage.have} total={coverage.total} size={52} stroke={5} trackClassName="stroke-black/10" />
            <span className="absolute inline-flex text-k13 font-extrabold tabular-nums text-ink">
              <AnimateNumber>{coverage.have}</AnimateNumber>/{coverage.total}
            </span>
          </div>
        ) : null}
        <div className="min-w-[8.5rem] flex-1" aria-live="polite">
          <p className="text-k17 font-bold leading-snug text-ink">{title}</p>
          <p className="mt-0.5 line-clamp-2 text-k14 text-ink-3">{detail}</p>
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          {added ? (
            <motion.span key="done" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={spring}
              className="ml-auto grid size-11 shrink-0 place-items-center rounded-full bg-fresh text-page" aria-hidden="true">
              <Check className="size-5" strokeWidth={3} />
            </motion.span>
          ) : canAdd ? (
            // AnimatePresence en mode popLayout mesure son enfant : un élément motion, qui accepte la référence.
            <motion.div key="add" className="ml-auto shrink-0" exit={{ scale: 0.5, opacity: 0 }} transition={spring}>
              <Pressable onClick={onAdd} disabled={adding}
                aria-label={`Ajouter ${addCount} ingrédient${addCount > 1 ? 's' : ''} manquant${addCount > 1 ? 's' : ''} aux courses`}
                className="flex h-11 items-center gap-1 rounded-full bg-ink px-3.5 text-k14 font-semibold text-page disabled:opacity-60">
                <Plus className="size-4" strokeWidth={3} aria-hidden="true" /> {adding ? 'Ajout…' : 'Ajouter'}
              </Pressable>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <Constraints constraints={constraints} />
      <details className="group mt-2 rounded-[20px] px-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-k14 font-semibold text-ink-2 [&::-webkit-details-marker]:hidden">
          Détails de la vérification
          <ChevronDown className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        </summary>
        <div className="space-y-1.5 pb-2 text-k14 text-ink-2">
          <p>{availability.status === 'available' ? `Ingrédients présents dans ton stock pour ${evaluation.servings} portions.` : availability.status === 'missing' ? 'Des ingrédients manquent.' : 'Stock à vérifier.'}</p>
          {availability.missing.length > 0 && <ul className="space-y-1">{availability.missing.map((item, index) => <li key={index}>{missingLine(item)}</li>)}</ul>}
          {availability.uncertainties.map((text, index) => <p key={'u' + index}>{text}</p>)}
          {availability.excluded_lot_reasons?.map(reason => <p key={reason.id}>{reason.message}</p>)}
          {constraints.limitations.map((text, index) => <p key={'l' + index} className="text-ink-3">{text}</p>)}
          <p className="text-k12 text-ink-3">Profil version {evaluation.profile_version} · calcul {formatDateTime(evaluation.calculated_at)}.</p>
        </div>
      </details>
    </section>
  );
}

/** Les contraintes de ton profil : l'incompatibilité est une alerte, le doute un avertissement. */
function Constraints({ constraints }: { constraints: RecipeEvaluation['constraints'] }) {
  const incompatible = constraints.status === 'incompatible';
  const verify = constraints.status === 'verify';
  return (
    <div role={incompatible ? 'alert' : undefined}
      className={cn('mt-3 rounded-[20px] px-4 py-3 text-k14', incompatible ? 'bg-rose text-rose-ink' : verify ? 'bg-amber/60 text-amber-ink' : 'text-ink-3')}>
      <p className={cn(incompatible || verify ? 'font-semibold' : '')}>
        {incompatible ? 'Incompatible avec ton profil alimentaire.' : verify ? 'Contraintes à vérifier.' : 'Aucune incompatibilité identifiée dans les informations connues.'}
      </p>
      {constraints.findings.map((finding, index) => <p key={index} className="mt-1">{finding.ingredient ? `${finding.ingredient} : ` : ''}{finding.message}</p>)}
    </div>
  );
}
