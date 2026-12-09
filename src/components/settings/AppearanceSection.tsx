/**
 * PRP-235 PR6 + fix(a11y) — AppearanceSection.
 *
 * 1) Theme: the device's setting, light or dark, in an iOS segmented control (colorize 2026-12-07)
 * 2) Carte « Préférences système détectées » read-only via
 *    `useAccessibility` — possible maintenant que le hook a été
 *    re-formaté (auparavant cassé avec `\n` littéraux à L68+).
 *
 * Les préférences d'accessibilité (reduced-motion, high-contrast,
 * large-text, forced-colors) sont contrôlées au niveau OS via les
 * media queries `prefers-*`. Kitchen OS les respecte
 * automatiquement (classes CSS posées sur `<html>`). On les expose
 * en read-only pour transparence — un toggle UI serait une
 * fausse promesse (pas d'override possible depuis l'app).
 */
import { Accessibility, Palette } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useTheme, type ThemePreference } from '@/hooks/useTheme';
import { useAccessibility } from '@/hooks/useAccessibility';
import { useUiV2 } from '@/hooks/useUiVersion';
import { setUiVersion } from '@/lib/uiVersion';
import { toast } from 'sonner';

interface OsPreferenceRowProps {
  label: string;
  detected: boolean;
  description: string;
}

function OsPreferenceRow({ label, detected, description }: OsPreferenceRowProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Badge variant={detected ? 'default' : 'secondary'} className="flex-shrink-0">
        {detected ? 'Détectée' : 'Non détectée'}
      </Badge>
    </div>
  );
}

const THEME_OPTIONS = [{ value:'system', label:'Système' }, { value:'light', label:'Clair' }, { value:'dark', label:'Sombre' }] as const;
const THEME_CHOSEN: Record<ThemePreference, string> = { system:'Le thème suit ton appareil.', light:'Thème clair activé.', dark:'Thème sombre activé.' };

export default function AppearanceSection() {
  const { preference, setTheme } = useTheme();
  const { settings } = useAccessibility();
  const isUiV2 = useUiV2();

  const chooseInterface = (next: boolean) => {
    setUiVersion(next ? 'v2' : 'v1');
    toast(next ? 'Nouvelle interface activée' : 'Ancienne interface rétablie', {
      description: next ? 'Elle s’applique à tout l’appareil. Tu peux revenir en arrière ici.' : undefined,
    });
  };

  const choose = (next: ThemePreference) => {
    setTheme(next);
    toast('Thème modifié', { description: THEME_CHOSEN[next] });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5" aria-hidden="true" />
            Apparence
          </CardTitle>
          <CardDescription>
            Personnalise l&apos;interface selon ton confort visuel.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="ui-v2-switch" className="text-sm font-medium">Nouvelle interface</label>
              <p id="ui-v2-switch-hint" className="text-sm text-muted-foreground">Celle par défaut. Éteins-la pour retrouver l’ancienne interface, sur cet appareil seulement.</p>
            </div>
            <Switch id="ui-v2-switch" aria-describedby="ui-v2-switch-hint" checked={isUiV2} onCheckedChange={chooseInterface} className="relative mt-0.5 !min-h-0 after:absolute after:-inset-3 after:content-['']" />
          </div>
          <SegmentedControl<ThemePreference> legend="Thème" options={THEME_OPTIONS} value={preference} onValueChange={choose} disabled={isUiV2} />
          <p className="mt-2 text-sm text-muted-foreground">
            {isUiV2
              ? 'La nouvelle interface existe pour l’instant en clair : ton choix de thème reviendra avec son thème sombre.'
              : '« Système » suit le réglage clair ou sombre de ton appareil.'}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Accessibility className="h-4 w-4" aria-hidden="true" />
            Préférences système détectées
          </CardTitle>
          <CardDescription>
            Kitchen OS respecte automatiquement les réglages
            d&apos;accessibilité de ton système. Pour les modifier, va dans les
            réglages de ton OS.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <OsPreferenceRow
            label="Animations réduites"
            detected={settings.reducedMotion}
            description="Réduit les animations et transitions visuelles."
          />
          <Separator />
          <OsPreferenceRow
            label="Contraste élevé"
            detected={settings.highContrast}
            description="Renforce les contrastes pour faciliter la lecture."
          />
          <Separator />
          <OsPreferenceRow
            label="Texte agrandi"
            detected={settings.largeText}
            description="Augmente la taille des éléments d&apos;interface."
          />
          <Separator />
          <OsPreferenceRow
            label="Couleurs forcées (Windows)"
            detected={settings.forcedColors}
            description="Utilise la palette de couleurs définie par le système."
          />
        </CardContent>
      </Card>
    </div>
  );
}
