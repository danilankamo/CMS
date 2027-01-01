import assert from 'node:assert/strict';
import test from 'node:test';
import { createMockRequestsApi } from './mockRequestsApi.js';

test('mock list returns requester requests newest first with Mongo-shaped id and summary fields', async () => {
  const api = createMockRequestsApi({ delayMs: 0, slowDelayMs: 0 });
  const result = await api.listMyRequests();

  assert.equal(result.success, true);
  assert.ok(result.requests.length >= 4);
  assert.match(result.requests[0].id, /^[a-f0-9]{24}$/);
  assert.match(result.requests[0].requestId, /^REQ-\d{4}-\d{5}$/);
  assert.ok(
    new Date(result.requests[0].createdAt).getTime() >=
      new Date(result.requests[1].createdAt).getTime()
  );
  assert.equal(typeof result.requests[0].hasPhoto, 'boolean');
  assert.ok(result.requests[0].building);
});

test('mock createRequest stores new request + photo and makes both readable via list, detail, and photo endpoints', async () => {
  const api = createMockRequestsApi({ delayMs: 0, slowDelayMs: 0 });
  const photoFile = new Blob(['png-bytes'], { type: 'image/png' });
  photoFile.name = 'broken-tap.png';

  const created = await api.createRequest({
    title: 'Leaking sink tap',
    description: 'Sink tap in dorm washroom is leaking continuously.',
    category: 'Plumbing & Water',
    campusArea: '4 Kilo (CNCS)',
    building: '4 Kilo Male Dormitory - Block A',
    floor: '2',
    room: 'Dorm 204',
    photo: [photoFile],
  });

  assert.match(created.id, /^[a-f0-9]{24}$/);
  assert.equal(created.photo.url, `/api/requests/${created.id}/photo`);
  assert.equal(created.status, 'Submitted');

  const listResult = await api.listMyRequests();
  assert.equal(listResult.requests[0].id, created.id);
  assert.equal(listResult.requests[0].hasPhoto, true);

  const detail = await api.getMyRequest(created.id);
  assert.equal(detail.title, 'Leaking sink tap');

  const blob = await api.fetchRequestPhoto(created.id);
  assert.equal(blob.size, photoFile.size);
});

test('mock scenarios trigger empty, server error, unauthorized, and not-found states', async () => {
  let scenario = 'empty';
  const api = createMockRequestsApi({
    getScenario: () => scenario,
    delayMs: 0,
    slowDelayMs: 0,
  });

  const emptyRes = await api.listMyRequests();
  assert.deepEqual(emptyRes.requests, []);
  assert.equal(emptyRes.pagination.total, 0);

  scenario = 'server-error';
  await assert.rejects(api.listMyRequests(), (err) => err?.response?.status === 500);

  scenario = 'unauthorized';
  await assert.rejects(api.getMyRequest('676f1a2b3c4d5e6f7a8b9c14'), (err) => err?.response?.status === 403);

  scenario = 'not-found';
  await assert.rejects(api.getMyRequest('676f1a2b3c4d5e6f7a8b9c14'), (err) => err?.response?.status === 404);
});

test('Sprint 3 admin list returns all requests and worker list returns only assigned active jobs', async () => {
  let scenario = 'normal';
  const api = createMockRequestsApi({
    getScenario: () => scenario,
    delayMs: 0,
    slowDelayMs: 0,
  });

  const adminList = await api.listAdminRequests();
  assert.ok(adminList.requests.length >= 4);

  const workerList = await api.listWorkerAssignedRequests({ workerId: 'mock-technician-1' });
  assert.ok(workerList.requests.length >= 1);
  for (const job of workerList.requests) {
    assert.ok(['Assigned', 'In Progress'].includes(job.status));
  }

  const otherWorkerList = await api.listWorkerAssignedRequests({ workerId: 'someone-else' });
  assert.deepEqual(otherWorkerList.requests, []);

  scenario = 'empty';
  assert.deepEqual((await api.listAdminRequests()).requests, []);
  assert.deepEqual((await api.listWorkerAssignedRequests()).requests, []);

  scenario = 'unauthorized';
  await assert.rejects(api.listAdminRequests(), (err) => err?.response?.status === 403);
  await assert.rejects(api.listWorkerAssignedRequests(), (err) => err?.response?.status === 403);
});

test('Sprint 3 task actions assign, reject, and advance worker status', async () => {
  const api = createMockRequestsApi({
    getScenario: () => 'normal',
    delayMs: 0,
    slowDelayMs: 0,
  });

  const rejected = await api.rejectRequest(
    '676f1a2b3c4d5e6f7a8b9c14',
    'Duplicate request already scheduled'
  );
  assert.equal(rejected.status, 'Rejected');
  assert.equal(rejected.rejectionReason, 'Duplicate request already scheduled');

  const taskApi = createMockRequestsApi({
    getScenario: () => 'normal',
    delayMs: 0,
    slowDelayMs: 0,
  });
  const assigned = await taskApi.assignRequest(
    '676f1a2b3c4d5e6f7a8b9c14',
    'mock-technician-1'
  );
  assert.equal(assigned.status, 'Assigned');
  assert.equal(assigned.assignedWorker.id, 'mock-technician-1');

  const inProgress = await taskApi.updateRequestStatus(
    assigned.id,
    'In Progress',
    'Inspection complete'
  );
  assert.equal(inProgress.status, 'In Progress');
  assert.equal(inProgress.notes.at(-1).text, 'Inspection complete');

  const completed = await taskApi.updateRequestStatus(
    assigned.id,
    'Completed',
    'Repair complete'
  );
  assert.equal(completed.status, 'Completed');
});
