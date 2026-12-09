import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useTheme } from '../useTheme';

function Probe({ label }: { label: string }) {
  const { theme, toggleTheme } = useTheme();
  return <button onClick={toggleTheme}>{label}: {theme}</button>;
}
afterEach(()=>jest.restoreAllMocks());
// Le thème ne compte que dans l'ancienne interface (la nouvelle n'existe qu'en clair pour l'instant).
jest.mock('@/lib/uiVersion', () => ({ ...jest.requireActual('@/lib/uiVersion'), readUiVersion: () => 'v1' }));
// Colorize 2026-12-07: with nothing chosen, the theme follows the device; a choice made in the app wins.
function deviceDark(matches:boolean) {
  const listeners:(()=>void)[]=[];
  const media={ matches, media:'(prefers-color-scheme: dark)', onchange:null, addListener:jest.fn(), removeListener:jest.fn(),
    addEventListener:jest.fn((_type:string,listener:()=>void)=>{ listeners.push(listener); }), removeEventListener:jest.fn(), dispatchEvent:jest.fn() };
  jest.spyOn(window,'matchMedia').mockReturnValue(media as unknown as MediaQueryList);
  return { media, change:(next:boolean)=>{ media.matches=next; act(()=>listeners.forEach(listener=>listener())); } };
}
test('a first visit follows the device, light or dark',()=>{
  localStorage.removeItem('theme');
  deviceDark(true);
  const view=render(<Probe label="Shell"/>);
  expect(screen.getByRole('button',{name:'Shell: dark'})).toBeInTheDocument();
  expect(document.documentElement).toHaveClass('dark');
  expect(document.documentElement.style.colorScheme).toBe('dark');
  view.unmount();
  jest.restoreAllMocks();
  deviceDark(false);
  render(<Probe label="Shell"/>);
  expect(screen.getByRole('button',{name:'Shell: light'})).toBeInTheDocument();
  expect(document.documentElement).not.toHaveClass('dark');
});
test('following the device, a change of its setting changes the theme at once',()=>{
  localStorage.removeItem('theme');
  const device=deviceDark(false);
  render(<Probe label="Shell"/>);
  device.change(true);
  expect(screen.getByRole('button',{name:'Shell: dark'})).toBeInTheDocument();
});
test('a theme chosen in the app wins over the device, until « Système » is chosen again',()=>{
  localStorage.setItem('theme','light');
  deviceDark(true);
  function Chooser() { const { theme, preference, setTheme } = useTheme(); return <button onClick={()=>setTheme('system')}>{preference} → {theme}</button>; }
  render(<Chooser/>);
  expect(screen.getByRole('button',{name:'light → light'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'light → light'}));
  expect(screen.getByRole('button',{name:'system → dark'})).toBeInTheDocument();
  expect(localStorage.getItem('theme')).toBeNull();
});
test('an explicit saved dark preference survives a new visit',()=>{
  localStorage.setItem('theme','dark');
  render(<Probe label="Shell"/>);
  expect(screen.getByRole('button',{name:'Shell: dark'})).toBeInTheDocument();
  expect(document.documentElement).toHaveClass('dark');
});
test('one toggle updates the shell, pages and notification consumers together', async () => {
  localStorage.setItem('theme','light');
  render(<><Probe label="Shell"/><Probe label="Page"/><Probe label="Notifications"/></>);
  fireEvent.click(screen.getByRole('button',{ name: 'Shell: light' }));
  await screen.findByRole('button',{ name: 'Page: dark' });
  expect(screen.getByRole('button',{ name: 'Notifications: dark' })).toBeInTheDocument();
  expect(document.documentElement).toHaveClass('dark');
  expect(localStorage.getItem('theme')).toBe('dark');
  fireEvent.click(screen.getByRole('button',{ name: 'Notifications: dark' }));
  await waitFor(() => expect(screen.getByRole('button',{ name: 'Shell: light' })).toBeInTheDocument());
  expect(document.documentElement).not.toHaveClass('dark');
});
test('the browser bar follows the chosen theme (V11-06 E3: no other layer overrides it any more)', async () => {
  const meta = document.createElement('meta');
  meta.setAttribute('name', 'theme-color');
  meta.setAttribute('content', '#965229');
  document.head.appendChild(meta);
  try {
    localStorage.setItem('theme','light');
    render(<Probe label="Shell"/>);
    expect(meta).toHaveAttribute('content', '#f9f5ef');
    fireEvent.click(screen.getByRole('button',{ name: 'Shell: light' }));
    await waitFor(() => expect(meta).toHaveAttribute('content', '#0b0905'));
  } finally {
    meta.remove();
  }
});
