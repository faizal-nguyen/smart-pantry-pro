import { useId } from 'react';
import { NativeSelect } from '@/components/ui/native-select';
import { DIET_LABELS, DIFFICULTY_LABELS, MEAL_LABELS, PROTEIN_LABELS, TIME_LABELS } from './libraryFilterLabels';
import { LIBRARY_DIETS, LIBRARY_DIFFICULTIES, LIBRARY_MEALS, LIBRARY_TIMES, type LibraryFilterDraft } from './libraryFilterParams';
import { LIBRARY_PROTEINS, cuisineLabel } from '@smart/shared';

type CuisineOption = { key: string; label: string };
interface LibraryFilterGroupsProps {
  value: LibraryFilterDraft;
  onChange: (next: LibraryFilterDraft) => void;
  cuisines: readonly CuisineOption[];
}

/**
 * V11-03 E2: the filter groups, one choice each. A second touch on the chosen value removes it.
 * Shared by the phone sheet (a draft) and the column from 900 px (applied at once).
 */
export default function LibraryFilterGroups({ value, onChange, cuisines }: LibraryFilterGroupsProps) {
  const set = <K extends keyof LibraryFilterDraft>(key: K, next: LibraryFilterDraft[K]) =>
    onChange({ ...value, [key]: value[key] === next ? undefined : next });
  const cuisineId = useId();
  // A cuisine named by a link but not offered stays visible, so that it can be removed.
  const options = value.cuisine && !cuisines.some(option => option.key === value.cuisine) ? [...cuisines, { key: value.cuisine, label: cuisineLabel(value.cuisine) }] : cuisines;
  return <div className="kitchen-filter-groups">
    <ChipGroup title="Temps total, au plus" options={LIBRARY_TIMES.map(time => [time, TIME_LABELS[time]])} selected={value.time} onSelect={time => set('time', time)} />
    <ChipGroup title="Type de repas" options={LIBRARY_MEALS.map(meal => [meal, MEAL_LABELS[meal]])} selected={value.meal} onSelect={meal => set('meal', meal)} />
    <ChipGroup title="Difficulté" options={LIBRARY_DIFFICULTIES.map(level => [level, DIFFICULTY_LABELS[level]])} selected={value.difficulty} onSelect={level => set('difficulty', level)} />
    <ChipGroup title="Régime" options={LIBRARY_DIETS.map(diet => [diet, DIET_LABELS[diet]])} selected={value.diet} onSelect={diet => set('diet', diet)} />
    <ChipGroup title="Protéine" options={LIBRARY_PROTEINS.map(protein => [protein, PROTEIN_LABELS[protein]])} selected={value.protein} onSelect={protein => set('protein', protein)} />
    <div className="kitchen-filter-group">
      <label htmlFor={cuisineId} className="kitchen-filter-group-title">Type de cuisine</label>
      <NativeSelect id={cuisineId} value={value.cuisine ?? ''} onValueChange={cuisine => onChange({ ...value, cuisine: cuisine || undefined })}>
        <option value="">Toutes les cuisines</option>
        {options.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
      </NativeSelect>
    </div>
  </div>;
}

function ChipGroup<T extends string | number>({ title, options, selected, onSelect }: { title: string; options: [T, string][]; selected?: T; onSelect: (value: T) => void }) {
  const titleId = useId();
  return <div className="kitchen-filter-group" role="group" aria-labelledby={titleId}>
    <p id={titleId} className="kitchen-filter-group-title">{title}</p>
    <div className="kitchen-chips">
      {options.map(([option, label]) => <button key={String(option)} type="button" className="kitchen-chip" aria-pressed={selected === option} onClick={() => onSelect(option)}>{label}</button>)}
    </div>
  </div>;
}
