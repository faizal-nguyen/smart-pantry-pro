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
  fireEvent.click(screen.getByRole('button',{ name:'OK' }));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Contexte du repas')).toHaveTextContent('Ce soir · 30 min · 2 personnes · riz · Chaud');
  expect(screen.getByRole('button',{ name:'Modifier le repas' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  expect(screen.getByRole('group',{ name:/^Portions pour ce repas/ })).toHaveTextContent('2 personnes');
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
  fireEvent.click(screen.getByRole('button',{name:'Une personne de plus'}));
  fireEvent.click(screen.getByRole('button',{name:'OK'}));
  await waitFor(()=>expect(opener).toHaveFocus());
  expect(opener).toHaveAccessibleName(/3 personnes/);
  fireEvent.click(opener);
  expect(screen.getByRole('group',{name:/^Portions pour ce repas/})).toHaveAccessibleName('Portions pour ce repas 3 personnes');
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
  fireEvent.click(screen.getByRole('button',{name:'OK'}));
  await waitFor(()=>expect(screen.getByRole('region',{name:'Ton repas de ce midi'})).toHaveFocus());
});

// Sheets 2026-12-07: « Annuler / OK », a segmented control for the meal, a stepper for the portions.
test('the choices are a draft: « Annuler », Escape or a drag down leave the meal as it was',async()=>{
  render(<Meal />);
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  fireEvent.change(screen.getByRole('combobox',{ name:'Temps disponible' }),{ target:{ value:'60' } });
  fireEvent.click(screen.getByRole('radio',{ name:'Déjeuner' }));
  fireEvent.click(screen.getByRole('button',{ name:'Annuler' }));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Contexte du repas')).toHaveTextContent('Ce soir · 20 min · 2 personnes · riz · Chaud');
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  expect(screen.getByRole('combobox',{ name:'Temps disponible' })).toHaveValue('20');
  fireEvent.change(screen.getByRole('combobox',{ name:'Temps disponible' }),{ target:{ value:'60' } });
  fireEvent.keyDown(document,{ key:'Escape',code:'Escape' });
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Contexte du repas')).toHaveTextContent('20 min');
});

test('the sheet has its own bar instead of the round close button, and the reset waits for « OK »',async()=>{
  render(<Meal />);
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  const dialog=screen.getByRole('dialog',{ name:'Ton repas' });
  expect(within(dialog).queryByRole('button',{ name:'Fermer' })).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button',{ name:'Réinitialiser ce repas' }));
  expect(screen.getByLabelText('Contexte du repas')).toHaveTextContent('20 min');
  fireEvent.click(within(dialog).getByRole('button',{ name:'OK' }));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Contexte du repas')).toHaveTextContent(/^Ce soir$/);
});

test('the meal is a segmented choice of three',async()=>{
  render(<Meal />);
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  const meal=screen.getByRole('group',{ name:'Repas' });
  expect(within(meal).getAllByRole('radio').map(radio=>radio.closest('label')?.textContent)).toEqual(['Déjeuner','Dîner','Collation']);
  expect(within(meal).getByRole('radio',{ name:'Dîner' })).toBeChecked();
  fireEvent.click(within(meal).getByRole('radio',{ name:'Collation' }));
  expect(within(meal).getByRole('radio',{ name:'Collation' })).toBeChecked();
  fireEvent.click(screen.getByRole('button',{ name:'OK' }));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Contexte du repas')).toHaveTextContent(/^Collation · /);
});

test('the portions step from the profile, between one and twelve',()=>{
  render(<MealContextPanel value={defaultMealContext} onChange={()=>undefined} defaults={{ servings:4 }}/>);
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  const portions=screen.getByRole('group',{ name:/^Portions pour ce repas/ });
  expect(portions).toHaveTextContent('4 personnes, selon ton profil');
  fireEvent.click(within(portions).getByRole('button',{ name:'Une personne de plus' }));
  expect(portions).toHaveAccessibleName('Portions pour ce repas 5 personnes');
  for (let i=0;i<10;i++) fireEvent.click(within(portions).getByRole('button',{ name:'Une personne de plus' }));
  expect(portions).toHaveTextContent('12 personnes');
  expect(within(portions).getByRole('button',{ name:'Une personne de plus' })).toBeDisabled();
  for (let i=0;i<11;i++) fireEvent.click(within(portions).getByRole('button',{ name:'Une personne de moins' }));
  expect(portions).toHaveTextContent('1 personne');
  expect(within(portions).getByRole('button',{ name:'Une personne de moins' })).toBeDisabled();
});

test('without a usual count, the first step starts at two people',()=>{
  render(<MealContextPanel value={defaultMealContext} onChange={()=>undefined}/>);
  fireEvent.click(screen.getByRole('button',{ name:'Modifier le repas' }));
  const portions=screen.getByRole('group',{ name:/^Portions pour ce repas/ });
  expect(portions).toHaveTextContent('Selon ton profil ou la recette');
  fireEvent.click(within(portions).getByRole('button',{ name:'Une personne de plus' }));
  expect(portions).toHaveTextContent('2 personnes');
});
