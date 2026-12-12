import { useEffect, useRef, useState } from 'react';
import type { ReceiptScan } from '@smart/shared';
import { RECEIPT_PHOTO_SIDE, resizePhoto } from '@/lib/photoResize';
import { scanReceipt } from '@/services/receipts';

/**
 * V11-01 E5b — reading one receipt photo, taken or picked: scaled down on the phone (2048 px, JPEG,
 * HEIC included), then read by the API. The reading may take half a minute: it can be cancelled. A
 * failure keeps the server's words (take the photo again, or check the purchases by hand).
 * Taken out of the former receipt page (refonte 2026-12-09; removed with the old interface, 2026-12-12).
 */
export function useReceiptCapture(owner: string, onScanned: (scan: ReceiptScan) => void) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const read = async (file: File | undefined) => {
    if (!file || controller.current) return;
    const mine = new AbortController();
    controller.current = mine;
    setReading(true); setError(null);
    try {
      const photo = await resizePhoto(file, RECEIPT_PHOTO_SIDE, 0.85);
      if (mine.signal.aborted) return;
      const scan = await scanReceipt(owner, photo, mine.signal);
      if (!mine.signal.aborted) onScanned(scan);
    } catch (failure) {
      if (mine.signal.aborted) return;
      setError(failure instanceof Error ? failure.message : 'La lecture du ticket a échoué. Réessaie.');
    } finally {
      if (controller.current === mine) { controller.current = null; setReading(false); }
    }
  };
  const cancel = () => { controller.current?.abort(); controller.current = null; setReading(false); };
  /** For a file field: the field is emptied, so the same photo can be picked again. */
  const picked = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    void read(file);
  };
  return { reading, error, read, cancel, picked };
}
