// Sous le grand titre du Profil (h1), les cartes de la rubrique Mémoire portent des h2 : pas de saut de niveau
// (2026-12-12, CardTitle donnait des h3). Les panneaux de l'assistant (autre chantier) sont simulés.
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import AssistantMemorySection from '../AssistantMemorySection';

jest.mock('@/components/assistant/MemoryPanel', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/assistant/ConversationHistoryList', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/usePrivacySettings', () => ({
  usePrivacySettings: () => ({ owner: 'A', isLoading: false, error: null, settings: { saveHistory: true, assistantMemoryEnabled: true }, updateSettings: jest.fn() }),
}));

test('les titres des cartes de la mémoire sont des h2, sans saut de niveau', () => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><AssistantMemorySection /></MemoryRouter></QueryClientProvider>);
  const headings = screen.getAllByRole('heading');
  expect(headings.map(heading => [heading.tagName, heading.textContent?.trim()])).toEqual([
    ['H2', 'Ce que l’assistant retient'],
    ...headings.slice(1, -1).map(heading => [heading.tagName, heading.textContent?.trim()]),
    ['H2', 'Conversations récentes'],
  ]);
  const levels = headings.map(heading => Number(heading.tagName.slice(1)));
  levels.reduce((previous, value) => { expect(value).toBeLessThanOrEqual(previous + 1); return value; }, 1);
});
