import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AssistantComposer from '../AssistantComposer';
import { groceriesNote } from '@/lib/groceriesNote';
import {postKeptGroceries} from '@/services/assistantApi';

const mockText = jest.fn(), mockRecognize = jest.fn();
let mockRequestSeq=0;
jest.mock('@/services/assistantApi', () => ({
  postAssistantText: (...args: unknown[]) => mockText(...args),
  postGroceryPhotos: (...args: unknown[]) => mockRecognize(...args),
  postKeptGroceries: jest.fn(), postAssistantUndo: jest.fn(),
  newClientRequestId: () => `99999999-9999-4999-8999-${String(++mockRequestSeq).padStart(12,'0')}`, patchAssistantConversation: jest.fn(),
}));
jest.mock('@/lib/photoResize', () => ({ KEPT_PHOTO_SIDE: 1024, resizePhoto: jest.fn(async () => new Blob(['jpeg'], { type: 'image/jpeg' })) }));
jest.mock('@/lib/agentEvents', () => ({ dispatchAgentDbChanged: jest.fn() }));
jest.mock('../AssistantModePicker', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/useDictation', () => ({ ...jest.requireActual('@/hooks/useDictation'),
  useDictation: () => ({ status: 'idle', recordingMs: 0, toggle: jest.fn(), cancel: jest.fn(), error: null }) }));

const kewpie = { name: 'Mayonnaise', quantity: 310, unit: 'ml', brand: 'Kewpie', expiry_date: null, photo: 1, barcode: null, confidence: 'high' as const };
const otafuku = { name: 'Yakisoba Sauce', quantity: 500, unit: 'g', brand: 'Otafuku', expiry_date: '2027-03-01', photo: 2, barcode: null, confidence: 'high' as const };
const file = (name: string) => new File(['x'], name, { type: 'image/jpeg' });
const onResponse = jest.fn();

function composer() {
  render(<QueryClientProvider client={new QueryClient()}><AssistantComposer expectedUserId="owner-a" onResponse={onResponse} /></QueryClientProvider>);
}
async function join(...names: string[]) {
  fireEvent.change(screen.getByLabelText('Photos à joindre'), { target: { files: names.map(file) } });
  await screen.findByRole('list', { name: 'Photos jointes' });
  await waitFor(() => expect(within(screen.getByRole('list', { name: 'Photos jointes' })).getAllByRole('img')).toHaveLength(Math.min(names.length, 4)));
}
const ask = (question: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: "Message à envoyer à l'assistant" }), { target: { value: question } });
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
};

beforeAll(() => {
  Object.assign(URL, { createObjectURL: jest.fn(() => `blob:photo-${Math.random()}`), revokeObjectURL: jest.fn() });
});
beforeEach(() => {
  jest.clearAllMocks();
  mockRequestSeq=0;
  mockRecognize.mockResolvedValue({ items: [kewpie, otafuku] });
  mockText.mockResolvedValue({ message: 'Des idées…', actions_executed: [], memory_results: [] });
});

test('a question about joined photos goes to the assistant with what the photos show; adding stays a choice', async () => {
  composer();
  await join('kewpie.jpg', 'otafuku.jpg');
  ask('Je fais quoi avec ça ?');
  await waitFor(() => expect(onResponse).toHaveBeenCalled());
  expect(mockRecognize).toHaveBeenCalledWith(expect.objectContaining({ photos: [expect.any(Blob), expect.any(Blob)], expectedUserId: 'owner-a' }));
  const sent = mockText.mock.calls[0][0].text as string;
  expect(sent).toBe(`Je fais quoi avec ça ?\n\n${groceriesNote([kewpie, otafuku])}`);
  expect(sent).toContain('📷 Sur mes photos (pas encore dans mon stock) : Mayonnaise Kewpie (310 ml) ; Yakisoba Sauce Otafuku (500 g, date limite 2027-03-01).');
  expect(mockText.mock.calls[0][0].groceryReviewPending).toBe(true);
  expect(screen.queryByRole('list', { name: 'Photos jointes' })).not.toBeInTheDocument();
  const card = screen.getByRole('region', { name: 'Produits vus sur tes photos' });
  expect(card).toHaveTextContent('Mayonnaise Kewpie, Yakisoba Sauce Otafuku');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(within(card).getByRole('button', { name: 'Ajouter au stock' }));
  expect(await screen.findByLabelText('Nom du produit 1')).toHaveValue('Mayonnaise');
  expect(screen.getByLabelText('Marque du produit 2')).toHaveValue('Otafuku');
});

test('follow-up chat cannot add pending photos; reopening an uncertain review retries the same batch',async()=>{
  jest.mocked(postKeptGroceries).mockRejectedValue(new Error('Réponse non confirmée.'));
  composer();await join('kewpie.jpg','otafuku.jpg');ask('Ajoute ces produits');
  await waitFor(()=>expect(onResponse).toHaveBeenCalledTimes(1));
  ask('Oui ajoute-les');
  await waitFor(()=>expect(mockText).toHaveBeenCalledTimes(2));
  expect(mockText.mock.calls[1][0].groceryReviewPending).toBe(true);
  const open=()=>fireEvent.click(within(screen.getByRole('region',{name:'Produits vus sur tes photos'})).getByRole('button',{name:'Ajouter au stock'}));
  open();fireEvent.click(await screen.findByRole('button',{name:'Ajouter 2 produits au stock'}));
  await screen.findByText('Réponse non confirmée.');
  const first=jest.mocked(postKeptGroceries).mock.calls[0][0];
  expect(first.photos).toHaveLength(2);expect(first.items.map(item=>item.photo)).toEqual([1,2]);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Fermer'}));
  open();fireEvent.click(await screen.findByRole('button',{name:'Ajouter 2 produits au stock'}));
  await waitFor(()=>expect(postKeptGroceries).toHaveBeenCalledTimes(2));
  expect(jest.mocked(postKeptGroceries).mock.calls[1][0].clientRequestId).toBe(first.clientRequestId);
});

test('photos sent without a question open the list to review; the assistant is not asked', async () => {
  composer();
  await join('kewpie.jpg');
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
  expect(await screen.findByRole('dialog', { name: 'Mes courses en photo' })).toBeInTheDocument();
  expect(mockText).not.toHaveBeenCalled();
});

test('a joined photo can be removed, and 4 photos is the most per message', async () => {
  composer();
  await join('1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg');
  expect(screen.getByRole('alert')).toHaveTextContent('4 photos au plus par message.');
  expect(screen.getByRole('button', { name: 'Joindre des photos' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retirer la photo 2' }));
  expect(within(screen.getByRole('list', { name: 'Photos jointes' })).getAllByRole('img')).toHaveLength(3);
  expect(screen.getByRole('button', { name: 'Joindre des photos' })).toBeEnabled();
});

describe('a photo of a dish goes to the chef with what it shows (owner decision, 2026-12-09)', () => {
  const dish = 'Des pilons de poulet crus, enrobés d’une marinade rouge type tandoori, dans le panier d’un air fryer.';
  test('with a question: the question and the description are sent, no review is opened', async () => {
    mockRecognize.mockResolvedValue({ items: [], scene: 'dish', description: dish });
    composer();
    await join('pilons.jpg');
    ask('Combien de minutes au Ninja ?');
    await waitFor(() => expect(onResponse).toHaveBeenCalled());
    expect(mockText.mock.calls[0][0].text).toBe(`Combien de minutes au Ninja ?\n\n📷 Ma photo montre : ${dish}`);
    expect(mockText.mock.calls[0][0].groceryReviewPending).toBe(false);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Produits vus sur tes photos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Photos jointes' })).not.toBeInTheDocument();
  });
  test('without a question: the chef is asked what it makes of the dish', async () => {
    mockRecognize.mockResolvedValue({ items: [], scene: 'dish', description: dish });
    composer();
    await join('pilons.jpg');
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    await waitFor(() => expect(onResponse).toHaveBeenCalled());
    expect(mockText.mock.calls[0][0].text).toBe(`Que m’en dis-tu ?\n\n📷 Ma photo montre : ${dish}`);
  });
  test('a photo that shows nothing readable: the question still goes, saying the photo was not read', async () => {
    mockRecognize.mockResolvedValue({ items: [] });
    composer();
    await join('table.jpg');
    ask('C’est quoi ?');
    await waitFor(() => expect(onResponse).toHaveBeenCalled());
    expect(mockText.mock.calls[0][0].text).toBe('C’est quoi ?\n\n📷 Ma photo jointe n’a pas pu être lue.');
  });
});
test('a photo alone that shows nothing readable keeps the photo and asks nothing', async () => {
  mockRecognize.mockResolvedValue({ items: [] });
  composer();
  await join('table.jpg');
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Aucune course reconnue sur ces photos.');
  expect(mockText).not.toHaveBeenCalled();
  expect(screen.getByRole('list', { name: 'Photos jointes' })).toBeInTheDocument();
});

test('a failed reply keeps everything; resending does not read the photos again', async () => {
  mockText.mockRejectedValueOnce(new Error('Réponse non confirmée.'));
  composer();
  await join('kewpie.jpg');
  ask('Ça se garde au frigo ?');
  expect(await screen.findByRole('alert')).toHaveTextContent('Réponse non confirmée.');
  expect(screen.getByRole('list', { name: 'Photos jointes' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
  await waitFor(() => expect(onResponse).toHaveBeenCalled());
  expect(mockRecognize).toHaveBeenCalledTimes(1);
  expect(mockText).toHaveBeenCalledTimes(2);
  expect(mockText.mock.calls[1][0].clientRequestId).toBe(mockText.mock.calls[0][0].clientRequestId);
});
