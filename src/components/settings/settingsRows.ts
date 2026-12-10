import { Bell, BookOpen, ChefHat, Palette, Refrigerator, Shield, User as UserIcon } from 'lucide-react';
import type { SettingsSection } from '@/hooks/useSettingsSection';

/** Les rubriques, dans l'ordre de la liste ; la nouvelle interface en reprend les libellés. */
export const SETTINGS_ROWS = [
  { id: 'cooking', label: 'Profil alimentaire', detail: 'Goûts, contraintes, objectifs, temps et portions', icon: ChefHat },
  { id: 'storage', label: 'Emplacements du stock', detail: 'Frigo, congélateur, placard et les tiens', icon: Refrigerator },
  { id: 'assistant-memory', label: 'Mémoire de l’assistant', detail: 'Souvenirs enregistrés et conversations', icon: BookOpen },
  { id: 'assistant-models', label: 'Modèles de l’assistant', detail: 'Configuration, modèles servis et coûts', icon: BookOpen },
  { id: 'data-privacy', label: 'Données et confidentialité', detail: 'Historique, export et conservation', icon: Shield },
  { id: 'account', label: 'Compte', detail: 'Connexion et informations personnelles', icon: UserIcon },
  { id: 'notifications', label: 'Notifications', detail: 'Rappels et autorisations', icon: Bell },
  { id: 'appearance', label: 'Apparence', detail: 'Clair, sombre et affichage', icon: Palette },
] satisfies Array<{ id: SettingsSection; label: string; detail: string; icon: typeof ChefHat }>;
