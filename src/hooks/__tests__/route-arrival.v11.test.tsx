import { lazy, Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useRouteArrival } from '../useRouteArrival';

/** Écran dont le titre ne paraît qu'après la lecture de ses données. */
function LateScreen({ delay = 50 }: { delay?: number }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { const timer = window.setTimeout(() => setLoaded(true), delay); return () => window.clearTimeout(timer); }, [delay]);
  return loaded ? <h1>Écran lent</h1> : <p role="status">Chargement…</p>;
}

/** Écran chargé à la demande, comme les écrans de l'application (lazy dans un Suspense). */
const DeferredScreen = lazy(() => new Promise<{ default: () => JSX.Element }>(resolve => {
  window.setTimeout(() => resolve({ default: () => <h1>Écran différé</h1> }), 100);
}));

/** Écran qui réécrit son adresse (ancre, REPLACE) pendant qu'il lit ses données. */
function RewritingScreen() {
  const navigate = useNavigate();
  useEffect(() => { navigate('/reecrit#suite', { replace: true }); }, [navigate]);
  return <LateScreen />;
}

/** Écran qui ouvre une feuille ou place un champ hors du contenu principal. */
function PortalScreen({ kind }: { kind: 'dialog' | 'field' }) {
  return <>
    <h1>Écran avec feuille</h1>
    {/* L'écran place lui-même le focus : c'est le cas testé. */}
    {createPortal(kind === 'dialog'
      ? <div role="dialog" aria-label="Feuille"><button type="button" autoFocus>Dans la feuille</button></div>
      : <input aria-label="Champ hors du contenu" autoFocus />, document.body)}
  </>;
}

function Shell() {
  useRouteArrival();
  const navigate = useNavigate();
  return (
    <>
      <nav>
        <Link to="/b">Vers B</Link>
        <Link to="/a?filtre=1">Filtrer</Link>
        <Link to="/lent">Vers l’écran lent</Link>
        <Link to="/tres-lent">Vers l’écran très lent</Link>
        <Link to="/champ">Vers le champ</Link>
        <Link to="/pertes#pertes">Vers les pertes</Link>
        <Link to="/differe">Vers l’écran différé</Link>
        <Link to="/reecrit">Vers l’écran qui réécrit son adresse</Link>
        <Link to="/ancienne">Vers une ancienne adresse</Link>
        <Link to="/feuille">Vers la feuille</Link>
        <Link to="/hors-contenu">Vers le champ hors du contenu</Link>
        <button type="button" onClick={() => navigate(-1)}>Retour</button>
      </nav>
      <main>
        <Routes>
          <Route path="/a" element={<h1>Écran A</h1>} />
          <Route path="/b" element={<><h1>Écran B</h1><button type="button">Une action</button></>} />
          <Route path="/lent" element={<LateScreen />} />
          <Route path="/tres-lent" element={<LateScreen delay={6000} />} />
          {/* L'écran place lui-même le focus : c'est le cas testé. */}
          <Route path="/champ" element={<><h1>Recherche</h1><input aria-label="Chercher" autoFocus /></>} />
          <Route path="/pertes" element={<h1>Pertes</h1>} />
          <Route path="/differe" element={<Suspense fallback={<p role="status">Chargement de l’écran…</p>}><DeferredScreen /></Suspense>} />
          <Route path="/reecrit" element={<RewritingScreen />} />
          <Route path="/ancienne" element={<Navigate to="/lent" replace />} />
          <Route path="/feuille" element={<PortalScreen kind="dialog" />} />
          <Route path="/hors-contenu" element={<PortalScreen kind="field" />} />
        </Routes>
      </main>
    </>
  );
}

// Comme l'application : les changements d'écran passent par une transition React.
const show = (path = '/a') => render(<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Shell /></MemoryRouter>);
const go = (name: string) => fireEvent.click(screen.getByRole('link', { name }));

let scroll: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  scroll.mockRestore();
});

test('au premier affichage, rien ne bouge : ni défilement, ni focus', () => {
  show();
  expect(scroll).not.toHaveBeenCalled();
  expect(document.body).toHaveFocus();
});

test('un nouvel écran s’ouvre en haut, et son titre reçoit le focus', () => {
  show();
  go('Vers B');
  expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  expect(screen.getByRole('heading', { name: 'Écran B' })).toHaveFocus();
});

test('un changement de filtre dans l’adresse ne fait ni remonter ni changer le focus', () => {
  show();
  const link = screen.getByRole('link', { name: 'Filtrer' });
  link.focus();
  fireEvent.click(link);
  expect(scroll).not.toHaveBeenCalled();
  expect(link).toHaveFocus();
});

test('en arrière, la position quittée est laissée au navigateur ; le titre reçoit le focus', () => {
  show();
  go('Vers B');
  scroll.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
  expect(scroll).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: 'Écran A' })).toHaveFocus();
});

test('un titre qui paraît après la lecture reçoit le focus à son arrivée', async () => {
  show();
  go('Vers l’écran lent');
  expect(screen.getByRole('status')).toBeInTheDocument();
  await act(async () => { jest.advanceTimersByTime(60); });
  expect(screen.getByRole('heading', { name: 'Écran lent' })).toHaveFocus();
});

test('si la personne touche l’écran avant l’arrivée du titre, on ne lui reprend pas le focus', async () => {
  show();
  go('Vers l’écran lent');
  const back = screen.getByRole('button', { name: 'Retour' });
  fireEvent.pointerDown(back);
  back.focus();
  await act(async () => { jest.advanceTimersByTime(60); });
  expect(back).toHaveFocus();
});

test('un écran qui place lui-même le focus le garde', () => {
  show();
  go('Vers le champ');
  expect(screen.getByRole('textbox', { name: 'Chercher' })).toHaveFocus();
});

test('avec une ancre aussi, l’écran s’ouvre en haut : c’est à lui de descendre à sa cible une fois affichée', () => {
  show();
  go('Vers les pertes');
  expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  expect(screen.getByRole('heading', { name: 'Pertes' })).toHaveFocus();
});

test('un écran chargé à la demande : en haut tout de suite, puis le focus sur son titre quand il paraît', async () => {
  show();
  go('Vers l’écran différé');
  await act(async () => { jest.advanceTimersByTime(150); });
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('heading', { name: 'Écran différé' })).toHaveFocus();
});

test('une réécriture de l’adresse sur le même écran n’abandonne pas l’attente du titre', async () => {
  show();
  go('Vers l’écran qui réécrit son adresse');
  await act(async () => { jest.advanceTimersByTime(60); });
  expect(screen.getByRole('heading', { name: 'Écran lent' })).toHaveFocus();
  expect(scroll).toHaveBeenCalledTimes(1);
});

test('une ancienne adresse redirigée : une seule arrivée, sur l’écran final', async () => {
  show();
  go('Vers une ancienne adresse');
  await act(async () => { jest.advanceTimersByTime(60); });
  expect(screen.getByRole('heading', { name: 'Écran lent' })).toHaveFocus();
});

test('une feuille ouverte à l’arrivée garde le focus', () => {
  show();
  go('Vers la feuille');
  expect(screen.getByRole('button', { name: 'Dans la feuille' })).toHaveFocus();
});

test('un champ actif garde le focus, même hors du contenu principal', () => {
  show();
  go('Vers le champ hors du contenu');
  expect(screen.getByRole('textbox', { name: 'Champ hors du contenu' })).toHaveFocus();
});

test('passé le délai, un titre très tardif ne prend plus le focus', async () => {
  show();
  go('Vers l’écran très lent');
  await act(async () => { jest.advanceTimersByTime(6100); });
  // Le titre est arrivé après les trois secondes d'attente.
  expect(screen.getByRole('heading', { name: 'Écran lent' })).toBeInTheDocument();
  expect(document.body).toHaveFocus();
});
