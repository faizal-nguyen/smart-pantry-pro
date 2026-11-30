import { useState, type KeyboardEvent } from 'react';
import { BASE_STORAGE_LOCATIONS, STORAGE_KIND_LABELS, STORAGE_LOCATION_KINDS, baseStorageLocation, storageLocationKey, type StorageLocationKind } from '@smart/shared';
import { useStorageLocations } from '@/hooks/useStorageLocations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const NONE = '';
const NEW = '__new__';

interface LocationPickerProps {
  id: string;
  label: string;
  /** The lot's location text, as written. */
  value: string;
  /** The name to write, or null for no location (never an empty text). */
  onChange: (location: string | null) => void;
  disabled?: boolean;
}

/**
 * V11-05 E3 (D6) — where a lot goes: a base location, one of the account's own, or a new one with
 * its kind. It writes the location's name; the database derives the location from it. A text no
 * longer listed stays selected as it is, and an older spelling shows its location without being
 * rewritten until another location is picked. A native select opens the system picker on phones.
 */
export default function LocationPicker({ id, label, value, onChange, disabled }: LocationPickerProps) {
  const { custom, available, create } = useStorageLocations();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(''), [kind, setKind] = useState<StorageLocationKind>('other');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const key = storageLocationKey(value);
  const own = custom.find(location => storageLocationKey(location.name) === key);
  const listed = baseStorageLocation(value)?.name ?? own?.name;
  const current = key && !listed ? value.trim() : null;
  const selected = adding ? NEW : !key ? NONE : listed ?? current!;

  const add = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const written = available ? await create(name, kind) : name.trim();
      if (!written) throw new Error('Donne un nom à cet emplacement.');
      onChange(written);
      setAdding(false); setName(''); setKind('other');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'L’emplacement n’a pas pu être enregistré. Réessaie.');
    } finally { setBusy(false); }
  };
  const addOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    void add();
  };

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <label htmlFor={id} className="block text-sm">{label}</label>
        <select id={id} className="h-11 w-full rounded-md border bg-background px-2" disabled={disabled || busy} value={selected}
          onChange={event => {
            const next = event.target.value;
            setError(null);
            if (next === NEW) { setAdding(true); return; }
            setAdding(false);
            onChange(next === NONE ? null : next);
          }}>
          <option value={NONE}>Aucun emplacement</option>
          <optgroup label="Emplacements de base">
            {BASE_STORAGE_LOCATIONS.map(base => <option key={base.name} value={base.name}>{base.name}</option>)}
          </optgroup>
          {custom.length > 0 && <optgroup label="Mes emplacements">
            {custom.map(location => <option key={location.id} value={location.name}>{location.name}</option>)}
          </optgroup>}
          {current && <optgroup label="Emplacement actuel"><option value={current}>{current}</option></optgroup>}
          <option value={NEW}>Nouvel emplacement…</option>
        </select>
      </div>
      {adding && (
        <div className="space-y-2 rounded-md border p-3">
          <label className="block space-y-1 text-sm">
            Nom du nouvel emplacement
            <Input className="h-11" maxLength={100} value={name} autoFocus disabled={busy}
              onChange={event => setName(event.target.value)} onKeyDown={addOnEnter} />
          </label>
          {available && (
            <label className="block space-y-1 text-sm">
              Type d’emplacement
              <select className="h-11 w-full rounded-md border bg-background px-2" value={kind} disabled={busy}
                onChange={event => setKind(event.target.value as StorageLocationKind)}>
                {STORAGE_LOCATION_KINDS.map(option =>
                  <option key={option} value={option}>{STORAGE_KIND_LABELS[option]}</option>)}
              </select>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" disabled={busy} aria-label="Ajouter cet emplacement" onClick={() => void add()}>
              {busy ? 'Ajout…' : 'Ajouter'}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={busy}
              onClick={() => { setAdding(false); setError(null); }}>Annuler</Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
