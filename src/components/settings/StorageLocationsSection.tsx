import { useState, type FormEvent } from 'react';
import { STORAGE_KIND_LABELS, STORAGE_LOCATION_KINDS, type StorageLocationKind } from '@smart/shared';
import { useStorageLocations } from '@/hooks/useStorageLocations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/**
 * V11-05 E3 (D6) — the account's own storage locations: added with their kind, deleted once
 * empty (the database refuses otherwise), never renamed. The base ones are always offered.
 */
export default function StorageLocationsSection() {
  const locations = useStorageLocations();
  const [name, setName] = useState(''), [kind, setKind] = useState<StorageLocationKind>('other');
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<string>) => {
    if (busy) return;
    setBusy(true); setError(null); setMessage('');
    try { setMessage(await action()); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Action non confirmée. Réessaie.'); }
    finally { setBusy(false); }
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const written = await locations.create(name, kind);
      setName(''); setKind('other');
      return `« ${written} » est ajouté.`;
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Frigo, Congélateur et Placard sont toujours proposés. Ajoute les tiens : une cave, le frigo du garage…
        Un emplacement ne se renomme pas : crée le nouveau, déplace les produits, puis supprime l’ancien.
      </p>
      {locations.isError && <div role="alert" className="space-y-2"><p>Les emplacements ne peuvent pas être lus.</p>
        <Button className="min-h-11" variant="outline" onClick={() => void locations.refetch()}>Réessayer</Button></div>}
      {!locations.available ? (
        <p className="text-sm">Les emplacements personnels ne sont pas encore disponibles. Réessaie un peu plus tard.</p>
      ) : (
        <>
          {locations.custom.length > 0 ? (
            <ul aria-label="Mes emplacements" className="divide-y rounded-lg border">
              {locations.custom.map(location => (
                <li key={location.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0"><span className="block font-medium break-words">{location.name}</span>
                    <span className="block text-sm text-muted-foreground">{STORAGE_KIND_LABELS[location.kind]}</span></span>
                  <Button className="min-h-11" variant="outline" disabled={busy} aria-label={`Supprimer ${location.name}`}
                    onClick={() => void run(async () => { await locations.remove(location.id); return `« ${location.name} » est supprimé.`; })}>
                    Supprimer
                  </Button>
                </li>
              ))}
            </ul>
          ) : !locations.isLoading && <p className="text-sm">Aucun emplacement personnel pour l’instant.</p>}
          <form className="space-y-3 rounded-lg border p-3" onSubmit={add}>
            {/* h2 : premier niveau sous le grand titre de la rubrique. */}
            <h2 className="font-semibold">Nouvel emplacement</h2>
            <label className="block space-y-1 text-sm">Nom
              <Input className="h-11" maxLength={100} value={name} disabled={busy} onChange={event => setName(event.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">Type
              <select className="h-11 w-full rounded-md border bg-background px-2" value={kind} disabled={busy}
                onChange={event => setKind(event.target.value as StorageLocationKind)}>
                {STORAGE_LOCATION_KINDS.map(option =>
                  <option key={option} value={option}>{STORAGE_KIND_LABELS[option]}</option>)}
              </select>
            </label>
            <Button type="submit" className="min-h-11" disabled={busy}>{busy ? 'Enregistrement…' : 'Ajouter'}</Button>
          </form>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </div>
  );
}
