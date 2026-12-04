import { Button } from '@/components/ui/button';
import type { ScreenWakeLock, ScreenWakeLockState } from '@/hooks/useScreenWakeLock';

const TEXT: Record<Exclude<ScreenWakeLockState, 'off'>, string> = {
  active: 'Écran maintenu allumé.',
  unsupported: 'L’écran peut s’éteindre : cet appareil ne permet pas de le garder allumé.',
  refused: 'L’écran peut s’éteindre : le téléphone ne l’a pas permis, par exemple en mode économie d’énergie.',
};

interface ScreenAwakeNoticeProps { wakeLock: ScreenWakeLock }

/** V11-03 E5 — whether the screen stays on while cooking: a quiet line, never an alert. */
export default function ScreenAwakeNotice({ wakeLock }: ScreenAwakeNoticeProps) {
  if (wakeLock.state === 'off') return null;
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
    <p className="text-sm text-muted-foreground">{TEXT[wakeLock.state]}</p>
    {wakeLock.state === 'refused' && <Button className="min-h-11" variant="outline" onClick={wakeLock.retry}>Garder l’écran allumé</Button>}
  </div>;
}
