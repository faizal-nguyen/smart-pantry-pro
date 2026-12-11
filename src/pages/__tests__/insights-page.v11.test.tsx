import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InsightsPage from '../InsightsPage';

// « Mes analyses » : la nouvelle interface ou l'écran actuel, selon l'interface choisie.
let mockV2 = true;
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => mockV2 }));
jest.mock('@/components/kitchen-ui/insights/InsightsScreen', () => ({ __esModule: true, default: () => <p>Nouvel écran</p> }));
jest.mock('@/components/insights', () => ({
  InsightsDashboard: () => <p>Ancien stock</p>,
  WasteSection: () => <p>Anciennes pertes</p>,
}));
jest.mock('@/components/layout/KitchenPageHeader', () => ({ __esModule: true, default: ({ title }: { title: string }) => <h1>{title}</h1> }));

const show = () => render(<MemoryRouter><InsightsPage /></MemoryRouter>);

test('dans la nouvelle interface, c’est le nouvel écran', async () => {
  mockV2 = true;
  show();
  expect(await screen.findByText('Nouvel écran')).toBeInTheDocument();
  expect(screen.queryByText('Ancien stock')).toBeNull();
});

test('dans l’ancienne, l’écran actuel reste', () => {
  mockV2 = false;
  show();
  expect(screen.getByRole('heading', { name: 'Mes analyses' })).toBeInTheDocument();
  expect(screen.getByText('Ancien stock')).toBeInTheDocument();
  expect(screen.getByText('Anciennes pertes')).toBeInTheDocument();
  expect(screen.queryByText('Nouvel écran')).toBeNull();
});
