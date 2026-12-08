import { useEffect, useSyncExternalStore } from 'react';
import { readUiVersion, subscribeUiVersion } from '@/lib/uiVersion';

const isV2Snapshot = () => readUiVersion() === 'v2';

/**
 * Vrai quand la nouvelle interface est active. Pose aussi la classe `ui-v2` sur <html> :
 * elle porte la police Figtree et les fonds de la nouvelle interface (index.css).
 */
export function useUiV2(): boolean {
  const isV2 = useSyncExternalStore(subscribeUiVersion, isV2Snapshot, () => false);
  useEffect(() => {
    document.documentElement.classList.toggle('ui-v2', isV2);
  }, [isV2]);
  return isV2;
}
