import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import RecipePageCapture from '../RecipePageCapture';
import { resizePhoto } from '@/lib/photoResize';
import { scanRecipePage } from '@/services/recipeScan';

// V11-06 S3: a recipe page taken or picked, scaled down on the phone, read by the API, handed to the form.
const OWNER = '00000000-0000-4000-8000-000000000001';
jest.mock('@/lib/photoResize', () => ({ RECIPE_PAGE_PHOTO_SIDE: 2048, resizePhoto: jest.fn(async () => new Blob(['jpeg'], { type: 'image/jpeg' })) }));
jest.mock('@/services/recipeScan', () => ({ scanRecipePage: jest.fn() }));
const result = { draft: { title: 'Tarte' }, adaptations: [] } as never;
const page = new File(['heic'], 'page.heic', { type: 'image/heic' });
beforeEach(() => jest.clearAllMocks());

const pick = () => fireEvent.change(screen.getByLabelText('Image de la page'), { target: { files: [page] } });

test('a page picked is scaled down on the phone, never sent as it is, then read for its owner and handed to the form', async () => {
  jest.mocked(scanRecipePage).mockResolvedValueOnce(result);
  const onScanned = jest.fn();
  render(<RecipePageCapture owner={OWNER} onScanned={onScanned} />);
  pick();
  await waitFor(() => expect(onScanned).toHaveBeenCalledWith(result));
  expect(resizePhoto).toHaveBeenCalledWith(page, 2048, 0.85);
  const [owner, photo, signal] = jest.mocked(scanRecipePage).mock.calls[0];
  expect(owner).toBe(OWNER);
  expect(photo).not.toBe(page);
  expect(signal).toBeInstanceOf(AbortSignal);
});

test('the camera opens only when asked, and the photo is said not to be kept', () => {
  render(<RecipePageCapture owner={OWNER} onScanned={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Prendre une photo' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Choisir une image' })).toBeEnabled();
  expect(screen.getByLabelText('Photo de la page')).toHaveAttribute('capture', 'environment');
  expect(screen.getByLabelText('Image de la page')).toHaveAttribute('accept', expect.stringContaining('.heic'));
  expect(screen.getByText(/jamais la photo/)).toBeInTheDocument();
});

test('a reading can be cancelled; its answer is then ignored', async () => {
  let answer!: (value: never) => void;
  jest.mocked(scanRecipePage).mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }));
  const onScanned = jest.fn();
  render(<RecipePageCapture owner={OWNER} onScanned={onScanned} />);
  pick();
  fireEvent.click(await screen.findByRole('button', { name: 'Annuler la lecture' }));
  const signal = jest.mocked(scanRecipePage).mock.calls[0][2] as AbortSignal;
  expect(signal.aborted).toBe(true);
  answer(result);
  await screen.findByRole('button', { name: 'Choisir une image' });
  expect(onScanned).not.toHaveBeenCalled();
});

test('a failure is said in the words of the server, and another photo can be tried', async () => {
  jest.mocked(scanRecipePage).mockRejectedValueOnce(new Error('Aucune recette n’a été trouvée sur cette photo : reprends la page entière.'));
  render(<RecipePageCapture owner={OWNER} onScanned={jest.fn()} />);
  pick();
  expect(await screen.findByRole('alert')).toHaveTextContent('Aucune recette n’a été trouvée sur cette photo');
  expect(screen.getByRole('button', { name: 'Choisir une image' })).toBeEnabled();
});
