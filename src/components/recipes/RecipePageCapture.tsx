/**
 * V11-06 S3 — the photo of a recipe page (book, magazine, card), taken or picked, scaled down on the
 * phone (2048 px, JPEG, HEIC included, never the original file) and read by the API into a draft for
 * the form. The camera only opens when asked. The reading may take half a minute: it can be cancelled.
 * A failure says what to do, in the server's words.
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, ImageUp } from 'lucide-react';
import type { RecipeScanResult } from '@smart/shared';
import { Button } from '@/components/ui/button';
import { RECIPE_PAGE_PHOTO_SIDE, resizePhoto } from '@/lib/photoResize';
import { scanRecipePage } from '@/services/recipeScan';

const PHOTO_QUALITY = 0.85;

interface RecipePageCaptureProps {
  owner: string;
  onScanned: (result: RecipeScanResult) => void;
}

export default function RecipePageCapture({ owner, onScanned }: RecipePageCaptureProps) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const read = async (file: File | undefined) => {
    if (!file || controller.current) return;
    const mine = new AbortController();
    controller.current = mine;
    setReading(true); setError(null);
    try {
      const photo = await resizePhoto(file, RECIPE_PAGE_PHOTO_SIDE, PHOTO_QUALITY);
      if (mine.signal.aborted) return;
      const result = await scanRecipePage(owner, photo, mine.signal);
      if (!mine.signal.aborted) onScanned(result);
    } catch (failure) {
      if (mine.signal.aborted) return;
      setError(failure instanceof Error ? failure.message : 'La lecture de la recette a échoué. Réessaie.');
    } finally {
      if (controller.current === mine) { controller.current = null; setReading(false); }
    }
  };
  const cancel = () => { controller.current?.abort(); controller.current = null; setReading(false); };
  const picked = (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ''; void read(file); };

  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">
      Page de livre, de magazine ou fiche : à plat, entière et bien éclairée. Seule la recette lue est gardée, jamais la photo ;
      rien n’est enregistré avant que tu valides.
    </p>
    {reading
      ? <div role="status" className="space-y-3">
        <p className="text-sm">Lecture de la page… cela peut prendre une trentaine de secondes.</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={cancel}>Annuler la lecture</Button>
      </div>
      : <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11 gap-2" onClick={() => camera.current?.click()}><Camera className="h-4 w-4" aria-hidden="true" />Prendre une photo</Button>
        <Button type="button" variant="outline" className="min-h-11 gap-2" onClick={() => picker.current?.click()}><ImageUp className="h-4 w-4" aria-hidden="true" />Choisir une image</Button>
      </div>}
    {/* The buttons open these fields; they stay out of the tab order. */}
    <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Photo de la page" onChange={picked} />
    <input ref={picker} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-label="Image de la page" onChange={picked} />
    {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
  </div>;
}
