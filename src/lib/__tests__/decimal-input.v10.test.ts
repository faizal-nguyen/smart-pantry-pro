import { parseDecimalInput } from '../decimalInput';

// V11-05 E9 (review 2026-12-02): an amount typed the French way, never a number JavaScript happens to read.
test('a typed amount reads French decimals and thousands, and nothing else', () => {
  expect(parseDecimalInput('400')).toBe(400);
  expect(parseDecimalInput(' 0,75 ')).toBe(0.75);
  expect(parseDecimalInput('1.5')).toBe(1.5);
  expect(parseDecimalInput('1 000')).toBe(1000);
  expect(parseDecimalInput('1 000,5')).toBe(1000.5);
  expect(parseDecimalInput('1 000')).toBe(1000);
  for (const text of ['', '  ', '1e2', '0x10', 'beaucoup', '1,2,3', '-4', ',5', '5,']) expect(parseDecimalInput(text)).toBeNull();
});
