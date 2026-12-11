import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { APP_LOCALE, EQUIPMENT, EQUIPMENT_FAMILIES, equipmentById, equipmentKey, type EquipmentEntry } from '@smart/shared';
import { Pressable } from '../Pressable';
import { ConfirmSheet } from '../ConfirmSheet';
import { EquipmentTile } from './EquipmentTile';
import { MAX_DEVICES, addTerm, deviceCount, deviceLabel, removeCustom, toggleDevice } from './myKitchenModel';
import { TOO_MANY, UNREADABLE_DRAFT, useMyKitchen } from './useMyKitchen';

const BASE_LABELS = EQUIPMENT.filter(entry => entry.base).map(entry => entry.label.toLocaleLowerCase(APP_LOCALE));
const BASE_NOTE = `${BASE_LABELS.slice(0, -1).join(', ')} et ${BASE_LABELS[BASE_LABELS.length - 1]} sont comptés d’office.`.replace(/^./, letter => letter.toLocaleUpperCase(APP_LOCALE));
/** Après un ajout, un retrait ou l'abandon du champ, le focus revient au bouton « Autre appareil ». */
const focusAddButton = () => requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-kitchen-add]')?.focus());
const searchable = (entry: EquipmentEntry) => equipmentKey(`${entry.label} ${entry.use} ${entry.synonyms.join(' ')}`);

/**
 * Ma cuisine (PRP V11-08 E1) : le matériel de la maison, par familles. Un toucher coche ou décoche ; rien
 * ne part avant « Enregistrer », et la sélection en cours reste gardée si l'on quitte l'écran.
 */
export function MyKitchenScreen({ cookingUrl }: { cookingUrl: string }) {
  const kitchen = useMyKitchen();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [term, setTerm] = useState('');
  const [note, setNote] = useState('');
  const [limit, setLimit] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const summary = useRef<HTMLParagraphElement>(null);
  const { selection } = kitchen;
  const count = deviceCount(selection);
  const key = equipmentKey(query);
  const visible = EQUIPMENT.filter(entry => !entry.base && (!key || searchable(entry).includes(key)));

  const toggle = (entry: EquipmentEntry) => {
    const on = selection.ids.includes(entry.id);
    if (!on && count >= MAX_DEVICES) { setLimit(TOO_MANY); return; }
    setLimit(null);
    kitchen.change(toggleDevice(selection, entry.id));
    setNote(on ? `${entry.label} décoché.` : `${entry.label} coché.`);
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    const result = addTerm(selection, term);
    if (result.kind === 'empty') return;
    if (result.kind === 'base') {
      setNote(`${equipmentById(result.id)!.label} est déjà compté d’office.`);
    } else {
      if (count >= MAX_DEVICES) { setLimit(TOO_MANY); return; }
      kitchen.change(result.selection);
      setNote(result.kind === 'device' ? `${equipmentById(result.id)!.label} coché.` : `${result.term} ajouté.`);
    }
    setLimit(null);
    closeAdd();
  };
  const closeAdd = () => {
    setTerm('');
    setAdding(false);
    focusAddButton();
  };
  const remove = (item: string) => {
    kitchen.change(removeCustom(selection, item));
    setNote(`${item} retiré.`);
    focusAddButton();
  };
  const confirmSave = async () => {
    if ((await kitchen.save()) !== 'saved') return;
    setConsent(false);
    toast.success('Ta cuisine est enregistrée.');
    // La barre « Enregistrer » disparaît : le focus va au résumé de la cuisine plutôt qu'en haut de la page.
    requestAnimationFrame(() => summary.current?.focus({ preventScroll: true }));
  };
  const onSave = () => {
    if (kitchen.needsConsent) setConsent(true);
    else void confirmSave();
  };

  if (kitchen.loading) return <p role="status" className="px-5 text-k15 text-ink-2">Lecture de ta cuisine…</p>;
  if (kitchen.loadError) {
    return (
      <div role="alert" className="mx-4 rounded-[24px] bg-elevated p-4 shadow-card ring-1 ring-line">
        <p className="text-k15 text-ink">Ton profil ne peut pas être lu pour l’instant. Ton matériel n’est pas modifié.</p>
        <Pressable onClick={kitchen.reload} className="mt-3 h-11 w-full rounded-full bg-canvas text-k15 font-semibold text-ink">Relire mon profil</Pressable>
      </div>
    );
  }
  if (kitchen.legacy) {
    return (
      <div className="mx-4 rounded-[24px] bg-elevated p-4 shadow-card ring-1 ring-line">
        <p className="text-k15 text-ink">Tes anciennes préférences doivent d’abord être vérifiées dans ton profil alimentaire. Ta cuisine sera modifiable ensuite.</p>
        <Link to={cookingUrl} className="mt-3 flex h-11 items-center justify-center rounded-full bg-ink text-k15 font-semibold text-page outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
          Ouvrir mon profil alimentaire
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-32">
      <p aria-live="polite" className="sr-only">{note}</p>
      <div className="mx-4 rounded-[26px] bg-gradient-to-br from-[#eef6ff] via-[#f3efff] to-[#fff0f4] dark:from-[#102743] dark:via-[#291e45] dark:to-[#3e1820] p-5">
        <p ref={summary} tabIndex={-1} className="text-k17 font-bold leading-snug tracking-[-0.01em] text-ink outline-none">
          {kitchen.declared || kitchen.dirty ? (count ? `${deviceLabel(count)} dans ta cuisine` : 'Les bases seulement') : 'Ta cuisine n’est pas encore renseignée'}
        </p>
        <p className="mt-1.5 text-k14 leading-snug text-ink-2">
          Les idées de repas en tiennent compte : une recette qui demande un appareil que tu n’as pas est signalée « à vérifier ».
        </p>
      </div>

      {kitchen.stale && (
        <div role="status" className="mx-4 mt-4 rounded-[20px] bg-amber px-4 py-3">
          <p className="text-k15 font-medium text-ink">Ton matériel a changé ailleurs depuis ta sélection en cours.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Pressable onClick={() => { kitchen.keepSelection(); setNote('Ta sélection est gardée.'); }} className="h-11 flex-1 rounded-full bg-ink px-4 text-k15 font-semibold text-page">Garder ma sélection</Pressable>
            <Pressable onClick={() => { kitchen.discard(); setNote('Ton matériel enregistré est affiché.'); }} className="h-11 flex-1 rounded-full bg-elevated px-4 text-k15 font-semibold text-ink">Repartir du profil</Pressable>
          </div>
        </div>
      )}
      {kitchen.pending && !kitchen.resumable && (
        <div role="status" className="mx-4 mt-4 rounded-[20px] bg-amber px-4 py-3">
          <p className="text-k15 font-medium text-ink">Une modification de ton profil alimentaire attend sa confirmation. Reprends-la dans ton profil alimentaire.</p>
          <Link to={cookingUrl} className="mt-2 flex h-11 items-center justify-center rounded-full bg-ink text-k15 font-semibold text-page outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
            Ouvrir mon profil alimentaire
          </Link>
        </div>
      )}
      {kitchen.pending && kitchen.resumable && (
        <div role="status" className="mx-4 mt-4 rounded-[20px] bg-amber px-4 py-3">
          <p className="text-k15 font-medium text-ink">Une sauvegarde de ton profil attend encore sa confirmation.</p>
          <Pressable
            onClick={() => void kitchen.resumePending().then(result => { if (result === 'saved') toast.success('Ton profil est enregistré.'); })}
            aria-disabled={kitchen.busy || undefined}
            className="mt-2 h-11 w-full rounded-full bg-ink text-k15 font-semibold text-page aria-disabled:opacity-60"
          >
            {kitchen.busy ? 'Envoi…' : 'Reprendre l’envoi'}
          </Pressable>
        </div>
      )}
      {kitchen.error && !kitchen.canSave && !consent && (
        <p role="alert" className="mx-4 mt-4 rounded-[20px] bg-rose px-4 py-3 text-k15 font-medium text-rose-ink">{kitchen.error}</p>
      )}
      {kitchen.pendingError && (
        <p role="alert" className="mx-4 mt-4 rounded-[20px] bg-rose px-4 py-3 text-k15 font-medium text-rose-ink">{kitchen.pendingError}</p>
      )}
      {kitchen.unreadableDraft && (
        <div role="alert" className="mx-4 mt-4 rounded-[20px] bg-rose px-4 py-3">
          <p className="text-k15 font-medium text-rose-ink">{UNREADABLE_DRAFT}</p>
          <Pressable onClick={kitchen.discard} className="mt-2 h-11 w-full rounded-full bg-elevated text-k15 font-semibold text-ink">Repartir du profil enregistré</Pressable>
        </div>
      )}

      <label className="relative mx-4 mt-5 block">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" strokeWidth={2.4} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Chercher un appareil"
          aria-label="Chercher un appareil"
          className="h-12 w-full rounded-[14px] bg-canvas pl-10 pr-11 text-[16px] text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/30 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <Pressable aria-label="Effacer la recherche" onClick={() => setQuery('')} scale={0.85} className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full">
            <X className="size-4 text-ink-3" strokeWidth={2.6} aria-hidden="true" />
          </Pressable>
        )}
      </label>
      {!key && <p className="mx-5 mt-2.5 text-k13 text-ink-3">{BASE_NOTE}</p>}
      {limit && <p role="alert" className="mx-4 mt-3 rounded-[16px] bg-rose px-4 py-2.5 text-k14 font-medium text-rose-ink">{limit}</p>}

      {EQUIPMENT_FAMILIES.filter(family => family.id !== 'base').map(family => {
        const items = visible.filter(entry => entry.family === family.id);
        if (!items.length) return null;
        return (
          <section key={family.id} aria-labelledby={`kitchen-family-${family.id}`} className="mt-6 px-4">
            <h2 id={`kitchen-family-${family.id}`} className="px-1 pb-2.5 text-k18 !font-bold !tracking-[-0.02em] text-ink">{family.label}</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2.5">
              {items.map(entry => (
                <li key={entry.id} className="flex">
                  <EquipmentTile entry={entry} on={selection.ids.includes(entry.id)} onToggle={() => toggle(entry)} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {key && !visible.length && <p className="mx-5 mt-6 text-k15 text-ink-3">Aucun appareil de la liste. Ajoute-le avec « Autre appareil ».</p>}

      <section aria-labelledby="kitchen-family-custom" className="mt-6 px-4">
        <h2 id="kitchen-family-custom" className="px-1 pb-2.5 text-k18 !font-bold !tracking-[-0.02em] text-ink">Autres</h2>
        <ul className="flex flex-wrap gap-2">
          <AnimatePresence initial={false}>
            {selection.custom.map(item => (
              <motion.li
                key={equipmentKey(item)}
                layout
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.7, opacity: 0 }}
                className="flex h-11 max-w-full items-center gap-1 rounded-full bg-ink pl-4 pr-1 text-k14 font-semibold text-page"
              >
                <span className="min-w-0 truncate">{item}</span>
                <Pressable aria-label={`Retirer ${item}`} onClick={() => remove(item)} scale={0.85} className="grid size-9 shrink-0 place-items-center rounded-full focus-visible:ring-page/70">
                  <X className="size-4" strokeWidth={2.6} aria-hidden="true" />
                </Pressable>
              </motion.li>
            ))}
          </AnimatePresence>
          {!adding && (
            <li>
              <Pressable data-kitchen-add onClick={() => setAdding(true)} className="flex h-11 items-center gap-1.5 rounded-full bg-canvas px-4 text-k14 font-semibold text-ink">
                <Plus className="size-4" strokeWidth={2.8} aria-hidden="true" /> Autre appareil
              </Pressable>
            </li>
          )}
        </ul>
        {adding && (
          <form onSubmit={add} className="mt-3 flex flex-wrap gap-2">
            <input
              autoFocus
              value={term}
              onChange={event => setTerm(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape') closeAdd(); }}
              placeholder="Par exemple : déshydrateur"
              aria-label="Nom de l’appareil"
              maxLength={80}
              className="h-12 min-w-[12rem] flex-1 rounded-[14px] bg-canvas px-4 text-[16px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
            />
            <Pressable type="submit" className="h-12 rounded-full bg-ink px-5 text-k15 font-semibold text-page">Ajouter</Pressable>
            <Pressable onClick={closeAdd} className="h-12 rounded-full px-3 text-k15 font-semibold text-ink-2">Annuler</Pressable>
          </form>
        )}
      </section>

      {kitchen.canSave && (
        <div className="fixed inset-x-4 z-40 mx-auto max-w-[560px]" style={{ bottom: 'calc(var(--mobile-nav-total-height, 0px) + max(14px, env(safe-area-inset-bottom)))' }}>
          {kitchen.error && !consent && <p role="alert" className="mb-2 rounded-[18px] bg-rose px-4 py-2.5 text-k14 font-medium text-rose-ink shadow-card">{kitchen.error}</p>}
          <div className="k-glass flex items-center justify-end gap-2 rounded-[28px] p-2 pl-4 shadow-float">
            <p className="min-w-0 flex-1 text-k14 font-semibold text-ink-2 max-[359px]:sr-only">{kitchen.dirty ? 'À enregistrer' : 'Seulement les bases ?'}</p>
            {kitchen.dirty && (
              <Pressable onClick={() => { kitchen.discard(); setNote('Modifications annulées.'); }} className="h-12 shrink-0 rounded-full px-3 text-k15 font-semibold text-ink-2">Annuler</Pressable>
            )}
            <Pressable
              onClick={() => { if (!kitchen.busy) onSave(); }}
              aria-disabled={kitchen.busy || undefined}
              data-profile-action="save-kitchen"
              className="h-12 shrink-0 rounded-full bg-ink px-5 text-k16 font-bold text-page aria-disabled:opacity-60"
            >
              {kitchen.busy && !consent ? 'Enregistrement…' : 'Enregistrer'}
            </Pressable>
          </div>
        </div>
      )}

      <ConfirmSheet
        open={consent}
        onOpenChange={open => setConsent(open)}
        title="Enregistrer ta cuisine ?"
        text="Ton matériel rejoint ton profil alimentaire, qui adapte tes idées de repas. Ce profil n’est pas encore confirmé : l’enregistrer le confirme, avec ton matériel seulement. Tu pourras compléter le reste ensuite."
        confirmLabel="Enregistrer"
        pendingLabel="Enregistrement…"
        pending={kitchen.busy}
        error={consent ? kitchen.error : null}
        onConfirm={() => void confirmSave()}
        opener="save-kitchen"
      />
    </div>
  );
}
