import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InsightsPage from '../InsightsPage';

// « Mes analyses » : la page monte son écran.
jest.mock('@/components/kitchen-ui/insights/InsightsScreen', () => ({ __esModule: true, default: () => <p>Écran Mes analyses</p> }));

test('la page monte l’écran « Mes analyses »', () => {
  render(<MemoryRouter><InsightsPage /></MemoryRouter>);
  expect(screen.getByText('Écran Mes analyses')).toBeInTheDocument();
});
