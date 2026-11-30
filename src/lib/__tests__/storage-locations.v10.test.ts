import {
  BASE_STORAGE_LOCATIONS, LOCATION_MAX, STORAGE_KIND_LABELS, STORAGE_LOCATION_KINDS, baseStorageLocation, baseStorageLocationKeys, storageLocationKey,
} from '@smart/shared';

describe('storage locations (V11-05 E3, D6)', () => {
  it('names the three base locations in order, each with its kind', () => {
    expect(BASE_STORAGE_LOCATIONS.map(({ name, kind }) => [name, kind])).toEqual([
      ['Frigo', 'fridge'], ['Congélateur', 'freezer'], ['Placard', 'pantry'],
    ]);
    expect(STORAGE_LOCATION_KINDS).toEqual(['fridge', 'freezer', 'pantry', 'other']);
    expect(STORAGE_LOCATION_KINDS.map(kind => STORAGE_KIND_LABELS[kind])).toEqual(['Au frais', 'Congelé', 'À température ambiante', 'Autre']);
    expect(LOCATION_MAX).toBe(100);
  });

  it('brings a synonym or another spelling back to its base location', () => {
    expect(baseStorageLocation('  Réfrigérateur ')?.name).toBe('Frigo');
    expect(baseStorageLocation('FRIGIDAIRE')?.name).toBe('Frigo');
    expect(baseStorageLocation('congélateur')?.name).toBe('Congélateur');
    expect(baseStorageLocation('Congélo')?.name).toBe('Congélateur');
    expect(baseStorageLocation('freezer')?.name).toBe('Congélateur');
    expect(baseStorageLocation('placard')?.name).toBe('Placard');
    expect(baseStorageLocation('Cave')).toBeNull();
    expect(baseStorageLocation('   ')).toBeNull();
  });

  it('gives one key per location: synonyms share their base key, blanks have none', () => {
    expect(storageLocationKey('Réfrigérateur')).toBe(storageLocationKey('Frigo'));
    expect(storageLocationKey('congélateur')).toBe('congelateur');
    expect(storageLocationKey('  Cave   à  vin ')).toBe('cave a vin');
    expect(storageLocationKey('Cave')).toBe(storageLocationKey('cave'));
    expect(storageLocationKey('')).toBeNull();
    expect(storageLocationKey(null)).toBeNull();
    expect(storageLocationKey(undefined)).toBeNull();
  });

  it('lists the keys each base location answers to, as the database does', () => {
    expect(baseStorageLocationKeys()).toEqual([
      { name: 'Frigo', kind: 'fridge', keys: ['frigo', 'refrigerateur', 'frigidaire'] },
      { name: 'Congélateur', kind: 'freezer', keys: ['congelateur', 'congelo', 'freezer'] },
      { name: 'Placard', kind: 'pantry', keys: ['placard'] },
    ]);
  });
});
