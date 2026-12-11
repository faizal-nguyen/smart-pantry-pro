import { useState } from 'react';
import { resolveRecipeImageUrl } from '@smart/shared';
import { cn } from '@/lib/utils';
import { Emoji } from './Emoji';

export interface DishPhotoProps {
  imageUrl?: string | null;
  /** La photo d'en tête de page : chargée tout de suite, pas à la demande. */
  priority?: boolean;
  /** La taille de l'assiette de secours, sans photo. */
  fallbackSize?: number;
  className?: string;
}

/**
 * La photo d'un plat, en fond de sa carte : elle apparaît en fondu une fois chargée. Sans photo, ou si
 * elle ne charge pas, un fond chaud et une assiette gardent la place, sans plat substitué. Décorative :
 * la carte dit le nom du plat.
 */
export function DishPhoto({ imageUrl, priority = false, fallbackSize = 64, className }: DishPhotoProps) {
  const url = resolveRecipeImageUrl(imageUrl);
  return <DishImage key={url ?? 'absent'} url={url} priority={priority} fallbackSize={fallbackSize} className={className} />;
}

function DishImage({ url, priority, fallbackSize, className }: { url: string | null; priority: boolean; fallbackSize: number; className?: string }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const frame = cn('absolute inset-0 overflow-hidden bg-gradient-to-br from-[#f4ece1] to-[#e6d9c7] dark:from-[#2a2520] dark:to-[#1f1b17]', className);
  if (!url || state === 'error') {
    return <div className={cn(frame, 'grid place-items-center')} aria-hidden="true"><Emoji name="plate" size={fallbackSize} className="opacity-90" /></div>;
  }
  return (
    <div className={frame} aria-hidden="true">
      <img
        src={url} alt="" loading={priority ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" draggable={false}
        onLoad={() => setState('loaded')} onError={() => setState('error')}
        className={cn('size-full object-cover transition-opacity duration-300 motion-reduce:transition-none', state === 'loaded' ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  );
}
