import { inZone, zoneFilterValue, zoneOptions } from '../stockZones';

test('one option per location: spellings and synonyms join their base location, base locations first', () => {
  expect(zoneOptions(['congélateur', ' Congélateur ', 'Réfrigérateur', 'cave', 'Cave', 'Abri', '', null, undefined, 'Placard'])).toEqual([
    { key: 'frigo', label: 'Frigo' },
    { key: 'congelateur', label: 'Congélateur' },
    { key: 'placard', label: 'Placard' },
    { key: 'abri', label: 'Abri' },
    { key: 'cave', label: 'cave' },
  ]);
});

test('a lot is in a zone by its key, whatever the filter kept: a key, or an older text', () => {
  expect(inZone('congélateur', 'all')).toBe(true);
  expect(inZone(null, 'all')).toBe(true);
  expect(inZone('congélateur', 'congelateur')).toBe(true);
  expect(inZone('Congélo', 'Congélateur')).toBe(true);
  expect(inZone('Réfrigérateur', 'frigo')).toBe(true);
  expect(inZone('Cave', 'cave')).toBe(true);
  expect(inZone(null, 'cave')).toBe(false);
  expect(inZone('Placard', 'cave')).toBe(false);
});

test('the select shows the key of what the filter kept', () => {
  expect(zoneFilterValue('all')).toBe('all');
  expect(zoneFilterValue('Congélateur')).toBe('congelateur');
  expect(zoneFilterValue('   ')).toBe('all');
});
