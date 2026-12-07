/** PRP V11-07 — the ideas of a written week plan can be saved as recipes, and go on the menu of their slot. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AssistantMessageThread from '../AssistantMessageThread';
import { AddChefIdeaDialog } from '../AddChefIdeaDialog';
import { apiPost } from '@/lib/api';
import { toast } from 'sonner';

jest.mock('../AssistantRecipeProposals', () => ({ __esModule: true, default: () => null }));
jest.mock('@/lib/api', () => ({ apiPost: jest.fn() }));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));

const IDEA = [
  '**Mercredi soir — Nouilles thaïes aux gambas (idée hors bibliothèque)**',
  'Tes gambas font le cœur du repas.',
  '**2 personnes · 30 min**',
  '300 g de gambas crues, 2 œufs, 1 c. à soupe d’huile.',
  '1. Fais sauter les gambas.',
  '2. Ajoute les œufs.',
].join('\n');
const PLAN = ['**Mercredi midi — Palak paneer**', 'Pour finir le paneer.', '', IDEA, '', '### Courses', '- Panko'].join('\n');
const message = (content: string, metadata: Record<string, unknown> = {}) => ({ id: 'm1', conversation_id: 'c', user_id: 'u', role: 'assistant' as const,
  content, action_log_ids: [], metadata, created_at: new Date().toISOString() });

let ids = 0;
beforeEach(() => {
  // jsdom has no crypto.randomUUID (recipe-discovery.v10.test.tsx does the same).
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}` });
  Element.prototype.scrollIntoView = jest.fn();
  jest.mocked(apiPost).mockReset();
  jest.mocked(toast).mockReset();
});

test('a week plan offers one save per idea, none for a library recipe, and keeps the whole text', () => {
  render(<AssistantMessageThread messages={[message(PLAN)] as never} />);

  expect(screen.getAllByRole('button', { name: /à mes recettes/ })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Ajouter « Nouilles thaïes aux gambas » à mes recettes' })).toBeInTheDocument();
  expect(screen.getByText(/Pour finir le paneer/)).toBeInTheDocument();
  expect(screen.getByText(/Panko/)).toBeInTheDocument();
});

test('the dialog opens prefilled from the idea, with its slot offered for the menu', () => {
  render(<AssistantMessageThread messages={[message(PLAN, { week_plan_slots: [{ date: '2026-12-09', meal_type: 'dinner' }] })] as never} />);

  fireEvent.click(screen.getByRole('button', { name: 'Ajouter « Nouilles thaïes aux gambas » à mes recettes' }));

  expect(screen.getByLabelText('Titre')).toHaveValue('Nouilles thaïes aux gambas');
  expect(screen.getByLabelText('Personnes')).toHaveValue('2');
  expect(screen.getByLabelText('Durée (min)')).toHaveValue('30');
  expect(screen.getByLabelText('Ingrédient 1')).toHaveValue('gambas crues');
  expect(screen.getByLabelText('Quantité 1')).toHaveValue('300');
  expect(screen.getByLabelText('Étapes (une par ligne)')).toHaveValue('Fais sauter les gambas.\nAjoute les œufs.');
  expect(screen.getByLabelText('Mettre aussi au menu de mercredi soir')).toBeChecked();
});

test('saving calls the assistant route once with a command id, the reviewed recipe and the slot', async () => {
  jest.mocked(apiPost).mockResolvedValue({ recipe_id: 'r', menu: 'planned', sanitization: { changes: [], quality_flags: [], violations_remaining: [] } });
  const onOpenChange = jest.fn();
  render(<AddChefIdeaDialog open onOpenChange={onOpenChange} ideaText={IDEA} slot={{ date: '2026-12-09', meal_type: 'dinner', label: 'mercredi soir' }} />);

  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(apiPost).toHaveBeenCalledWith('/assistant/save-chef-idea', expect.objectContaining({
    command_id: expect.stringMatching(/^[0-9a-f-]{36}$/), title: 'Nouilles thaïes aux gambas', servings: 2, minutes: 30,
    instructions: ['Fais sauter les gambas.', 'Ajoute les œufs.'],
    ingredients: [{ name: 'gambas crues', quantity: 300, unit: 'g' }, { name: 'œufs', quantity: 2 }, { name: 'huile', quantity: 1, unit: 'c. à soupe' }],
    slot: { date: '2026-12-09', meal_type: 'dinner' },
  }));
  expect(toast).toHaveBeenCalledWith('Recette ajoutée', { description: 'Elle est aussi au menu de mercredi soir.' });
});

test('a slot taken since is said: the recipe is saved, not put on the menu', async () => {
  jest.mocked(apiPost).mockResolvedValue({ recipe_id: 'r', menu: 'slot_taken', sanitization: { changes: [], quality_flags: [], violations_remaining: [] } });
  render(<AddChefIdeaDialog open onOpenChange={jest.fn()} ideaText={IDEA} slot={{ date: '2026-12-09', meal_type: 'dinner', label: 'mercredi soir' }} />);

  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(toast).toHaveBeenCalledWith('Recette ajoutée', { description: 'Un repas occupe déjà mercredi soir : elle n’a pas été mise au menu.' }));
});

test('unchecked, the slot is not sent', async () => {
  jest.mocked(apiPost).mockResolvedValue({ recipe_id: 'r', sanitization: { changes: [], quality_flags: [], violations_remaining: [] } });
  render(<AddChefIdeaDialog open onOpenChange={jest.fn()} ideaText={IDEA} slot={{ date: '2026-12-09', meal_type: 'dinner', label: 'mercredi soir' }} />);

  fireEvent.click(screen.getByLabelText('Mettre aussi au menu de mercredi soir'));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(apiPost).toHaveBeenCalled());
  expect(jest.mocked(apiPost).mock.calls[0][1]).not.toHaveProperty('slot');
});

test('a recipe without servings or ingredients is not sent', async () => {
  render(<AddChefIdeaDialog open onOpenChange={jest.fn()} ideaText={'Yakisoba maison\nFais sauter les nouilles.'} />);

  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(toast.error).toHaveBeenCalledWith('Portions manquantes', expect.anything());
  fireEvent.change(screen.getByLabelText('Personnes'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(toast.error).toHaveBeenCalledWith('Ingrédients manquants', expect.anything());
  expect(apiPost).not.toHaveBeenCalled();
});
