import assert from 'node:assert/strict';
import test from 'node:test';
import { requestFormSchema } from './requestSchemas.js';

const requestValues = {
  title: 'Broken classroom light',
  description: 'Light is not working',
  category: 'Electrical & Lighting',
  campusArea: '4 Kilo (CNCS)',
  building: 'New Building (Graduate & CS)',
  floor: '',
  room: '',
};

test('accepts approved T-01 category and building values', () => {
  assert.equal(requestFormSchema.safeParse(requestValues).success, true);
});

test('requires a 10-character request description', () => {
  const result = requestFormSchema.safeParse({
    ...requestValues,
    description: 'Too short',
  });

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.path[0] === 'description'));
});

test('requires floor and room for an approved dormitory building', () => {
  const result = requestFormSchema.safeParse({
    ...requestValues,
    building: '4 Kilo Male Dormitory - Block A',
  });

  assert.equal(result.success, false);
  assert.deepEqual(
    result.error.issues
      .filter((issue) => ['floor', 'room'].includes(issue.path[0]))
      .map((issue) => issue.path[0])
      .sort(),
    ['floor', 'room']
  );
});
