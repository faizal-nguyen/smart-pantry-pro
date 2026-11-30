import { applyStep, stepsFor } from '../stockSteps';

test('pieces and packaging step by one unit; weights and volumes by half or to nothing (D7)', () => {
  expect(stepsFor(3, 'pièce')).toEqual(['minus', 'plus']);
  expect(stepsFor(3, 'unité(s)')).toEqual(['minus', 'plus']);
  expect(stepsFor(2, 'paquet')).toEqual(['minus', 'plus']);
  expect(stepsFor(1, 'pot')).toEqual(['minus', 'plus']);
  expect(stepsFor(500, 'g')).toEqual(['half', 'empty']);
  expect(stepsFor(1.5, 'L')).toEqual(['half', 'empty']);
  expect(stepsFor(2, 'c. à soupe')).toEqual(['half', 'empty']);
});

test('no step without a known quantity and its unit', () => {
  expect(stepsFor(Number.NaN, 'pièce')).toEqual([]);
  expect(stepsFor(Number.POSITIVE_INFINITY, 'g')).toEqual([]);
  expect(stepsFor(-1, 'g')).toEqual([]);
  expect(stepsFor(2, '')).toEqual([]);
  expect(stepsFor(2, null)).toEqual([]);
});

test('a step never goes below nothing, and a half keeps three decimals', () => {
  expect(applyStep(2, 'minus')).toBe(1);
  expect(applyStep(0.5, 'minus')).toBe(0);
  expect(applyStep(0, 'minus')).toBe(0);
  expect(applyStep(2, 'plus')).toBe(3);
  expect(applyStep(0.5, 'plus')).toBe(1.5);
  expect(applyStep(500, 'half')).toBe(250);
  expect(applyStep(0.125, 'half')).toBe(0.063);
  expect(applyStep(0.001, 'half')).toBe(0.001);
  expect(applyStep(750, 'empty')).toBe(0);
});
