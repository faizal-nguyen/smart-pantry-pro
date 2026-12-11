import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RoutineHeader from '../RoutineHeader';
import { isImmersiveRoute, openTaskHelp } from '@/lib/taskHelp';

jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: 'owner-a' }) }));
jest.mock('@/services/assistantApi', () => ({ postAssistantText: jest.fn(), newClientRequestId: () => 'request-1' }));
jest.mock('@/services/cookingSessions', () => ({ CookingSessionSchema: { safeParse: () => ({ success: false }) } }));

const page = (hidden = false) => (
  <MemoryRouter initialEntries={['/kitchen/cooking/session-a']}>
    <RoutineHeader hidden={hidden} />
    <button type="button">Aide du mode cuisine</button>
  </MemoryRouter>
);

// Refonte 2026-12-10 : le mode cuisine de la nouvelle interface masque la barre du haut ; il ouvre la même aide.
describe('l’aide ouverte depuis un écran sans barre', () => {
  test('la barre masquée reste dans la page, l’aide s’ouvre par l’évènement et rend le focus au bouton qui l’a demandée', async () => {
    const { container } = render(page(true));
    expect(container.querySelector('header')).toHaveAttribute('hidden');
    const opener = screen.getByRole('button', { name: 'Aide du mode cuisine' });
    opener.focus();
    act(() => openTaskHelp(opener));
    const dialog = await screen.findByRole('dialog', { name: 'Aide pour cette tâche' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(opener).toHaveFocus();
  });

  test('sans bouton à retrouver, la barre visible garde son propre retour de focus', async () => {
    render(page());
    expect(screen.getByRole('banner')).not.toHaveAttribute('hidden');
    act(() => openTaskHelp(null));
    const dialog = await screen.findByRole('dialog', { name: 'Aide pour cette tâche' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Aide' })).toHaveFocus();
  });

  test('seuls le mode cuisine et l’édition d’une recette prennent tout l’écran', () => {
    expect(isImmersiveRoute('/kitchen/cooking/40000000-0000-4000-8000-000000000001')).toBe(true);
    expect(isImmersiveRoute('/kitchen/cooking/abc/')).toBe(true);
    expect(isImmersiveRoute('/kitchen/cooking')).toBe(false);
    expect(isImmersiveRoute('/kitchen/recipes/abc')).toBe(false);
    expect(isImmersiveRoute('/kitchen/cooking/abc/autre')).toBe(false);
    expect(isImmersiveRoute('/kitchen/recipes/abc/edit')).toBe(true);
    expect(isImmersiveRoute('/kitchen/recipes/abc/edit/')).toBe(true);
    expect(isImmersiveRoute('/kitchen/recipes/abc/editer')).toBe(false);
    expect(isImmersiveRoute('/kitchen/recipes/edit')).toBe(false);
  });
});
