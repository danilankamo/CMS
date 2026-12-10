import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCreateRequestPayload, createRequestApi } from './requestApiCore.js';

const formValues = {
  title: 'Broken light',
  description: 'The light in the hallway is not working.',
  category: 'Electrical & Lighting',
  campusArea: '4 Kilo (CNCS)',
  building: 'New Building (Graduate & CS)',
  floor: '2',
  room: '204',
  photo: [{ name: 'photo.png' }],
};

test('builds the API payload without UI-only fields or the deferred photo', () => {
  assert.deepEqual(buildCreateRequestPayload(formValues), {
    title: 'Broken light',
    description: 'The light in the hallway is not working.',
    category: 'Electrical & Lighting',
    location: {
      building: 'New Building (Graduate & CS)',
      floor: '2',
      room: '204',
    },
  });
});

test('omits empty optional location fields', () => {
  assert.deepEqual(
    buildCreateRequestPayload({ ...formValues, floor: '', room: '' }).location,
    { building: 'New Building (Graduate & CS)' }
  );
});

test('posts the payload and returns the server-created request', async () => {
  const expectedRequest = { requestId: 'REQ-2026-00001' };
  const calls = [];
  const api = createRequestApi({
    async post(path, payload) {
      calls.push({ path, payload });
      return { data: { success: true, request: expectedRequest } };
    },
  });

  const request = await api.createRequest(formValues);

  assert.equal(request, expectedRequest);
  assert.deepEqual(calls, [
    { path: '/requests', payload: buildCreateRequestPayload(formValues) },
  ]);
});

test('rejects a success response without a request ID', async () => {
  const api = createRequestApi({
    async post() {
      return { data: { success: true, request: {} } };
    },
  });

  await assert.rejects(api.createRequest(formValues), /did not return a request ID/);
});
