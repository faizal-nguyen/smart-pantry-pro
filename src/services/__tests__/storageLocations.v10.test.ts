import { createStorageLocation, deleteStorageLocation, listStorageLocations, locationName } from '../storageLocations';

const OWNER = '00000000-0000-4000-8000-000000000001';
const CAVE = '40000000-0000-4000-8000-000000000001';
let mockSession: string | null = OWNER;
let mockResults: Array<{ data?: unknown; error: { code?: string; message: string } | null }> = [];
const mockCalls: Array<[string, ...unknown[]]> = [];
jest.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: mockSession ? { user: { id: mockSession } } : null } }) },
  from: (table: string) => {
    mockCalls.push(['from', table]);
    const query: Record<string, unknown> = {};
    for (const name of ['select', 'insert', 'delete', 'eq', 'order']) query[name] = (...args: unknown[]) => { mockCalls.push([name, ...args]); return query; };
    query.then = (resolve: (value: unknown) => unknown) => Promise.resolve(mockResults.shift() ?? { data: null, error: null }).then(resolve);
    return query;
  },
} }));
beforeEach(() => { mockCalls.length = 0; mockSession = OWNER; mockResults = []; });

test('the account’s locations are read in their order; a database without the table gives null, never an error', async () => {
  mockResults = [{ data: [{ id: CAVE, name: 'Cave', kind: 'pantry', sort_order: 0 }], error: null }];
  await expect(listStorageLocations(OWNER)).resolves.toEqual([{ id: CAVE, name: 'Cave', kind: 'pantry', sort_order: 0 }]);
  expect(mockCalls).toEqual([['from', 'storage_locations'], ['select', 'id,name,kind,sort_order'], ['eq', 'user_id', OWNER], ['order', 'sort_order'], ['order', 'name']]);
  mockResults = [{ error: { code: 'PGRST205', message: 'table not found' } }];
  await expect(listStorageLocations(OWNER)).resolves.toBeNull();
  mockResults = [{ error: { code: '42501', message: 'raw' } }];
  await expect(listStorageLocations(OWNER)).rejects.toThrow('Les emplacements ne peuvent pas être lus. Réessaie.');
});

test('a name is trimmed and bounded; a base location or its synonym gives the base name', () => {
  expect(locationName('  Cave à vin ')).toBe('Cave à vin');
  expect(locationName('réfrigérateur')).toBe('Frigo');
  expect(() => locationName('   ')).toThrow('Donne un nom de 1 à 100 caractères.');
  expect(() => locationName('x'.repeat(101))).toThrow('Donne un nom de 1 à 100 caractères.');
});

test('a new location is inserted with its kind; a base location is never created, its name is enough', async () => {
  await expect(createStorageLocation(OWNER, ' Cave ', 'pantry')).resolves.toBe('Cave');
  expect(mockCalls).toEqual([['from', 'storage_locations'], ['insert', { user_id: OWNER, name: 'Cave', kind: 'pantry' }]]);
  mockCalls.length = 0;
  await expect(createStorageLocation(OWNER, 'congélo', 'other')).resolves.toBe('Congélateur');
  expect(mockCalls).toEqual([]);
});

test('a location of the same name gives the existing one, spelled as the account wrote it', async () => {
  mockResults = [{ error: { code: '23505', message: 'duplicate key' } }, { data: [{ id: CAVE, name: 'Cave', kind: 'pantry', sort_order: 0 }], error: null }];
  await expect(createStorageLocation(OWNER, 'CAVE', 'other')).resolves.toBe('Cave');
});

test('deleting a location that still holds lots says to move them first, never with the raw message', async () => {
  mockResults = [{ data: [{ id: CAVE }], error: null }];
  await deleteStorageLocation(OWNER, CAVE);
  expect(mockCalls).toEqual([['from', 'storage_locations'], ['delete'], ['eq', 'user_id', OWNER], ['eq', 'id', CAVE], ['select', 'id']]);
  mockResults = [{ error: { code: '23503', message: 'violates foreign key constraint "inventory_location_fk"' } }];
  await expect(deleteStorageLocation(OWNER, CAVE)).rejects.toThrow('Des produits y sont encore rangés : déplace-les d’abord.');
  mockResults = [{ data: [], error: null }];
  await expect(deleteStorageLocation(OWNER, CAVE)).rejects.toThrow('Cet emplacement n’existe plus.');
  mockResults = [{ error: { code: 'PGRST205', message: 'table not found' } }];
  await expect(deleteStorageLocation(OWNER, CAVE)).rejects.toThrow('Les emplacements ne sont pas encore disponibles. Réessaie un peu plus tard.');
});

test('another account’s session never writes', async () => {
  mockSession = '00000000-0000-4000-8000-000000000002';
  await expect(createStorageLocation(OWNER, 'Cave', 'pantry')).rejects.toThrow('Reconnecte-toi');
  await expect(deleteStorageLocation(OWNER, CAVE)).rejects.toThrow('Reconnecte-toi');
  expect(mockCalls).toEqual([]);
});
