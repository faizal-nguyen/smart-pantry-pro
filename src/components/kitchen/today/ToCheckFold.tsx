import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { ReactNode } from 'react';

/**
 * Rank 6: what is left to check, folded and counted, after the stock to use soon. `cookings`: the
 * cookings left alone (`CookingCheck`), counted while they wait; an abandon still offered to undo
 * keeps the fold, uncounted.
 */
export default function ToCheckFold({ sharePending, produceCount, cookings, cookingCount = 0 }: { sharePending: boolean; produceCount: number; cookings?: ReactNode; cookingCount?: number }) {
  const count = (sharePending ? 1 : 0) + produceCount + cookingCount;
  if (count === 0 && !cookings) return null;
  return <details className="kitchen-fold">
    <summary><h2 className="kitchen-fold-title">{count ? `À vérifier (${count})` : 'À vérifier'}</h2></summary>
    <div>
      {cookings}
      {sharePending && <div className="kitchen-notice"><p>Un lien de recette reste à reprendre.</p><Button variant="outline" className="min-h-11" asChild><Link to="/share-target">Reprendre le partage</Link></Button></div>}
      {produceCount > 0 && <div className="kitchen-notice"><p>{produceCount} {produceCount === 1 ? 'fruit, légume ou herbe à vérifier' : 'fruits, légumes ou herbes à vérifier'} : en as-tu encore ?</p><Button className="min-h-11" variant="outline" asChild><Link to="/pantry/inventory#produce-review">Vérifier mon stock</Link></Button></div>}
    </div>
  </details>;
}
