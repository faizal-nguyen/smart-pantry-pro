import { cn } from '@/lib/utils';

export interface EmojiProps {
  /** Nom du fichier dans public/emoji, sans extension. */
  name: string;
  size?: number;
  className?: string;
}

/** Icône 3D décorative (Fluent Emoji de Microsoft, licence MIT : public/emoji/LICENSE). */
export function Emoji({ name, size = 32, className }: EmojiProps) {
  return (
    <img
      src={`/emoji/${name}.webp`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn('pointer-events-none select-none', className)}
      style={{ width: size, height: size }}
    />
  );
}
