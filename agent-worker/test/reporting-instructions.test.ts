import { test, expect } from 'bun:test';
import { reportingInstructions } from '../src/reporting-instructions';

test('relative-date context uses Melbourne at UTC date boundaries in summer and winter', () => {
  expect(reportingInstructions(new Date('2026-12-06T14:00:00Z'))).toContain('2026-12-07');
  expect(reportingInstructions(new Date('2026-06-06T14:00:00Z'))).toContain('2026-06-07');
});
