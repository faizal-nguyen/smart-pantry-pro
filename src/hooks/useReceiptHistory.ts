import { useEffect, useState } from 'react';
import type { ReceiptScanSummary } from '@smart/shared';
import { fetchReceiptHistory } from '@/services/receipts';

/** V11-01 E5b — the account's last receipts, newest first (null while reading). Shared by both interfaces. */
export function useReceiptHistory(owner: string) {
  const [items, setItems] = useState<ReceiptScanSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetchReceiptHistory(owner, controller.signal).then(setItems).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [owner]);
  return { items, failed };
}
