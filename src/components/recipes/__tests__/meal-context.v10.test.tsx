import { useRef, useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import MealContextPanel, { MealContextSheet } from '../MealContextPanel';
import { defaultMealContext, type MealContext } from '@/lib/mealContext';

function Meal({ variant='inline' }:{ variant?:'inline'|'prompt' }) {
  const [value, setValue] = useState<MealContext>({ minutes:'20',query:'riz',occasion:'dinner',servings:'2',craving:'warm' });
  return <MealContextPanel value={value} onChange={setValue} variant={variant} />;
}
test('editing one meal field preserves the other choices and returns focus to its opener', async () => {
  render(<Meal />);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  fireEvent.change(screen.getByRole('combobox',{ name:'Temps disponible' }),{ target:{ value:'30' } });
  fireEvent.click(screen.getByRole('button',{ name:'Voir les idées' }));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Contexte du repas')).toHaveTextContent('Ce soir · 30 min · 2 personnes · riz · Chaud');
  expect(screen.getByRole('button',{ name:'Modifier le repas' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  expect(screen.getByRole('combobox',{ name:'Portions pour ce repas' })).toHaveValue('2');
  fireEvent.keyDown(document,{ key:'Escape',code:'Escape' });
  expect(screen.getByLabelText('Contexte du repas')).toHaveTextContent('30 min');
});
test('only explicit reset clears the meal choices', async () => {
  render(<Meal />);
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  fireEvent.click(screen.getByRole('button',{ name:'Réinitialiser ce repas' }));
  expect(screen.getByRole('combobox',{ name:'Envie' })).toHaveValue('');
  expect(screen.getByRole('combobox',{ name:'Temps disponible' })).toHaveValue('');
});

test('the quiet prompt opens the same meal controls and preserves the selected portions',async()=>{
  render(<Meal variant="prompt"/>);
  const opener=screen.getByRole('button',{name:/Modifier le repas/});
  fireEvent.click(opener);
  fireEvent.change(screen.getByRole('combobox',{name:'Portions pour ce repas'}),{target:{value:'3'}});
  fireEvent.click(screen.getByRole('button',{name:'Voir les idées'}));
  await waitFor(()=>expect(opener).toHaveFocus());
  expect(opener).toHaveAccessibleName(/3 personnes/);
  fireEvent.click(opener);
  expect(screen.getByRole('combobox',{name:'Portions pour ce repas'})).toHaveValue('3');
});

test('the prompt states what the ideas are chosen for and names its action, without a search glyph',()=>{
  render(<Meal variant="prompt"/>);
  const opener=screen.getByRole('button',{name:/^20 min · 2 personnes · riz · Chaud ?, Modifier le repas$/});
  expect(opener).toHaveTextContent('20 min · 2 personnes · riz · Chaud');
  expect(opener).not.toHaveTextContent('Ce soir'); // the page title states the meal and follows it
  expect(within(opener).getByText(/^\s*le repas$/)).toHaveClass('sr-only'); // seen: « Modifier », heard: « Modifier le repas »
  expect(opener.querySelector('svg')).toBeNull();
});

test('with nothing chosen, the prompt is the invitation alone',()=>{
  render(<MealContextPanel variant="prompt" value={defaultMealContext} onChange={()=>undefined}/>);
  expect(screen.getByRole('button',{name:'Une envie, une contrainte ?'})).toBeInTheDocument();
});

test('the usual time and portions of the profile are stated as chosen',()=>{
  render(<MealContextPanel variant="prompt" value={defaultMealContext} onChange={()=>undefined} defaults={{ minutes:25,servings:4 }}/>);
  expect(screen.getByRole('button',{name:/^25 min · 4 personnes ?, Modifier le repas$/})).toBeInTheDocument();
});

test('the sheet says how long the choices last',()=>{
  render(<Meal variant="prompt"/>);
  fireEvent.click(screen.getByRole('button',{name:/Modifier le repas/}));
  expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/restent valables aujourd’hui/);
});

function MovedLine() {
  const [open,setOpen]=useState(true);
  const gone=useRef<HTMLButtonElement>(null), meal=useRef<HTMLElement>(null);
  return <><section ref={meal} tabIndex={-1} aria-label="Ton repas de ce midi" />
    <MealContextSheet value={defaultMealContext} onChange={()=>undefined} open={open} onOpenChange={setOpen} opener={gone} fallbackFocus={meal} /></>;
}
test('when the line has moved out of sight, closing the sheet gives the focus to the meal it changed',async()=>{
  render(<MovedLine/>);
  fireEvent.click(screen.getByRole('button',{name:'Voir les idées'}));
  await waitFor(()=>expect(screen.getByRole('region',{name:'Ton repas de ce midi'})).toHaveFocus());
});
