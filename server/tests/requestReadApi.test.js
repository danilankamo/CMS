import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { createApp } from '../app.js';
import {
  BUILDING_METADATA,
  CAMPUS_AREAS,
  CATEGORIES,
} from '../constants.js';
import {
  createGetMyRequestsHandler,
  createGetRequestDetailHandler,
} from '../controllers/requestController.js';
import { createProtectMiddleware } from '../middleware/authMiddleware.js';
import { createRequestRouter } from '../routes/requestRoutes.js';

const IDS = {
  owner: '675a0b1c2d3e4f5a6b7c8d01',
  anotherStudent: '675a0b1c2d3e4f5a6b7c8d02',
  staff: '675a0b1c2d3e4f5a6b7c8d03',
  admin: '675a0b1c2d3e4f5a6b7c8d04',
  technician: '675a0b1c2d3e4f5a6b7c8d05',
  unassignedTechnician: '675a0b1c2d3e4f5a6b7c8d06',
  request1: '676f1a2b3c4d5e6f7a8b9c01',
  request2: '676f1a2b3c4d5e6f7a8b9c02',
  request3: '676f1a2b3c4d5e6f7a8b9c03',
  requestOther: '676f1a2b3c4d5e6f7a8b9c04',
};

const USERS = {
  [IDS.owner]: { _id: IDS.owner, role: 'student' },
  [IDS.anotherStudent]: { _id: IDS.anotherStudent, role: 'student' },
  [IDS.staff]: { _id: IDS.staff, role: 'staff' },
  [IDS.admin]: { _id: IDS.admin, role: 'admin' },
  [IDS.technician]: { _id: IDS.technician, role: 'technician' },
  [IDS.unassignedTechnician]: {
    _id: IDS.unassignedTechnician,
    role: 'technician',
  },
};

function createRequestDoc({
  id,
  requester = IDS.owner,
  createdAt,
  assignedWorker = null,
} = {}) {
  return {
    _id: id,
    requestId: `REQ-${id.slice(-5)}`,
    title: `Request ${id.slice(-1)}`,
    description: 'A detailed description of the maintenance issue.',
    category: CATEGORIES[0],
    location: {
      campusArea: CAMPUS_AREAS[0],
      building: BUILDING_METADATA[0].name,
      floor: '2',
      room: '204',
    },
    photo: null,
    status: 'Submitted',
    requester,
    assignedWorker,
    rejectionReason: null,
    notes: [],
    statusHistory: [],
    createdAt,
    updatedAt: createdAt,
  };
}

function createReadModel(docs, { onFind } = {}) {
  return {
    find(filter) {
      onFind?.(filter);
      let results = docs.filter(
        (doc) => String(doc.requester) === String(filter.requester)
      );
      let offset = 0;
      let pageLimit = results.length;

      return {
        sort(sortOrder) {
          results = [...results].sort((left, right) => {
            for (const [field, direction] of Object.entries(sortOrder)) {
              const leftValue = field === '_id' ? left._id : left[field];
              const rightValue = field === '_id' ? right._id : right[field];
              if (leftValue !== rightValue) {
                return leftValue < rightValue
                  ? -direction
                  : direction;
              }
            }
            return 0;
          });
          return this;
        },
        skip(value) {
          offset = value;
          return this;
        },
        limit(value) {
          pageLimit = value;
          return Promise.resolve(results.slice(offset, offset + pageLimit));
        },
      };
    },
    async countDocuments(filter) {
      return docs.filter(
        (doc) => String(doc.requester) === String(filter.requester)
      ).length;
    },
    async findById(id) {
      return docs.find((doc) => String(doc._id) === String(id)) ?? null;
    },
  };
}

async function withReadApiServer(docs, run, { onFind } = {}) {
  const model = createReadModel(docs, { onFind });
  const protect = createProtectMiddleware({
    getSecret: () => 'read-api-test-secret',
    verifyToken: (token) => {
      if (!USERS[token]) throw new Error('invalid token');
      return { id: token };
    },
    findUserById: async (id) => USERS[id] ?? null,
  });

  const requestRouter = express.Router();
  requestRouter.get(
    '/mine',
    protect,
    createGetMyRequestsHandler({ MaintenanceRequestModel: model })
  );
  requestRouter.get(
    '/:id',
    protect,
    createGetRequestDetailHandler({ MaintenanceRequestModel: model })
  );

  const server = await new Promise((resolve) => {
    const app = createApp({ requestRouter });
    const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/requests/mine returns only own requests newest first with summary and pagination', async () => {
  const docs = [
    createRequestDoc({
      id: IDS.request1,
      createdAt: '2026-12-29T06:00:00.000Z',
    }),
    createRequestDoc({
      id: IDS.request2,
      createdAt: '2026-12-30T06:00:00.000Z',
    }),
    createRequestDoc({
      id: IDS.request3,
      createdAt: '2026-12-31T06:00:00.000Z',
    }),
    createRequestDoc({
      id: IDS.requestOther,
      requester: IDS.anotherStudent,
      createdAt: '2027-01-01T06:00:00.000Z',
    }),
  ];
  let receivedFilter;

  await withReadApiServer(
    docs,
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/requests/mine?page=1&limit=2`, {
        headers: { Authorization: `Bearer ${IDS.owner}` },
      });
      const body = await response.json();

      assert.equal(response.status, 200);
      assert.deepEqual(body.requests.map((request) => request.id), [
        IDS.request3,
        IDS.request2,
      ]);
      assert.deepEqual(body.requests[0], {
        id: IDS.request3,
        requestId: docs[2].requestId,
        title: docs[2].title,
        category: CATEGORIES[0],
        building: BUILDING_METADATA[0].name,
        status: 'Submitted',
        submittedAt: docs[2].createdAt,
        createdAt: docs[2].createdAt,
      });
      assert.deepEqual(body.pagination, {
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    },
    {
      onFind(filter) {
        receivedFilter = filter;
      },
    }
  );

  assert.deepEqual(receivedFilter, { requester: IDS.owner });
});

test('GET /api/requests/mine returns zero pagination totals when the requester has no requests', async () => {
  await withReadApiServer([], async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/requests/mine`, {
      headers: { Authorization: `Bearer ${IDS.owner}` },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.requests, []);
    assert.deepEqual(body.pagination, {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  });
});

async function assertInvalidPagination(query, field) {
  await withReadApiServer([], async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/requests/mine?${query}`, {
      headers: { Authorization: `Bearer ${IDS.owner}` },
    });
    const body = await response.json();

    assert.equal(response.status, 400, `${query} should be rejected`);
    assert.equal(body.code, 'VALIDATION_ERROR');
    assert.ok(body.errors[field]);
  });
}

test('GET /api/requests/mine rejects limit=21', {
  todo: 'The handler currently accepts limits above the Sprint 2 maximum.',
}, async () => {
  await assertInvalidPagination('limit=21', 'limit');
});

test('GET /api/requests/mine rejects limit=0', {
  todo: 'The handler currently normalizes a zero limit instead of rejecting it.',
}, async () => {
  await assertInvalidPagination('limit=0', 'limit');
});

test('GET /api/requests/mine rejects page=0', {
  todo: 'The handler currently normalizes page zero instead of rejecting it.',
}, async () => {
  await assertInvalidPagination('page=0', 'page');
});

test('GET /api/requests/mine rejects page=abc', {
  todo: 'The handler currently defaults a nonnumeric page instead of rejecting it.',
}, async () => {
  await assertInvalidPagination('page=abc', 'page');
});

test('production request routes register /mine before /:id', () => {
  const router = createRequestRouter({
    protectMiddleware: (_req, _res, next) => next(),
  });
  const getRoutes = router.stack
    .map((layer) => layer.route)
    .filter((route) => route?.methods.get)
    .map((route) => route.path);

  assert.ok(getRoutes.indexOf('/mine') >= 0);
  assert.ok(getRoutes.indexOf('/:id') >= 0);
  assert.ok(getRoutes.indexOf('/mine') < getRoutes.indexOf('/:id'));
});

test('GET /api/requests/:id returns the full owner response without worker or actor contact details', async () => {
  const doc = createRequestDoc({
    id: IDS.request1,
    createdAt: '2026-12-31T06:00:00.000Z',
    assignedWorker: {
      _id: IDS.technician,
      fullName: 'Assigned Technician',
      email: 'tech@aau.edu.et',
      phone: '0911000005',
      role: 'technician',
    },
  });
  doc.photo = {
    url: `/api/requests/${IDS.request1}/photo`,
    storageKey: 'private-storage-key',
    mimeType: 'image/jpeg',
    size: 256,
    originalName: 'leak.jpg',
  };
  doc.rejectionReason = 'Repair scheduled for next week.';
  doc.notes = [
    {
      _id: '676f1a2b3c4d5e6f7a8b9c11',
      text: 'Inspection completed.',
      author: {
        _id: IDS.technician,
        fullName: 'Assigned Technician',
        email: 'tech@aau.edu.et',
        phone: '0911000005',
        role: 'technician',
      },
      createdAt: '2026-12-31T07:00:00.000Z',
    },
  ];
  doc.statusHistory = [
    {
      oldStatus: null,
      newStatus: 'Submitted',
      changedBy: {
        _id: IDS.owner,
        fullName: 'Request Owner',
        email: 'owner@aau.edu.et',
        phone: '0911000001',
        role: 'student',
      },
      changedAt: '2026-12-31T06:00:00.000Z',
    },
  ];

  await withReadApiServer([doc], async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/requests/${IDS.request1}`, {
      headers: { Authorization: `Bearer ${IDS.owner}` },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.request.photo, {
      url: `/api/requests/${IDS.request1}/photo`,
      mimeType: 'image/jpeg',
      size: 256,
      originalName: 'leak.jpg',
    });
    assert.deepEqual(body.request.assignedWorker, {
      id: IDS.technician,
      name: 'Assigned Technician',
    });
    assert.equal(body.request.rejectionReason, doc.rejectionReason);
    assert.deepEqual(body.request.notes[0], {
      id: '676f1a2b3c4d5e6f7a8b9c11',
      text: 'Inspection completed.',
      author: { id: IDS.technician, name: 'Assigned Technician' },
      createdAt: '2026-12-31T07:00:00.000Z',
    });
    assert.deepEqual(body.request.statusHistory[0], {
      oldStatus: null,
      newStatus: 'Submitted',
      changedBy: {
        id: IDS.owner,
        name: 'Request Owner',
        role: 'student',
      },
      changedAt: '2026-12-31T06:00:00.000Z',
    });
    assert.equal(JSON.stringify(body).includes('email'), false);
    assert.equal(JSON.stringify(body).includes('phone'), false);
    assert.equal(JSON.stringify(body).includes('private-storage-key'), false);
  });
});

test('GET /api/requests/:id distinguishes malformed IDs from missing requests', async () => {
  await withReadApiServer([], async (baseUrl) => {
    const malformed = await fetch(`${baseUrl}/api/requests/not-an-object-id`, {
      headers: { Authorization: `Bearer ${IDS.owner}` },
    });
    const malformedBody = await malformed.json();
    assert.equal(malformed.status, 400);
    assert.equal(malformedBody.code, 'INVALID_ID');

    const missing = await fetch(`${baseUrl}/api/requests/${IDS.request1}`, {
      headers: { Authorization: `Bearer ${IDS.owner}` },
    });
    const missingBody = await missing.json();
    assert.equal(missing.status, 404);
    assert.equal(missingBody.code, 'NOT_FOUND');
  });
});

test('GET /api/requests/:id allows admin and assigned technician without contact details', async () => {
  const doc = createRequestDoc({
    id: IDS.request1,
    createdAt: '2026-12-31T06:00:00.000Z',
    assignedWorker: {
      _id: IDS.technician,
      fullName: 'Assigned Technician',
      email: 'tech@aau.edu.et',
      phone: '0911000005',
      role: 'technician',
    },
  });

  await withReadApiServer([doc], async (baseUrl) => {
    const results = await Promise.all(
      [IDS.technician, IDS.admin].map(async (actorId) => {
        const response = await fetch(`${baseUrl}/api/requests/${IDS.request1}`, {
          headers: { Authorization: `Bearer ${actorId}` },
        });
        return {
          actorId,
          status: response.status,
          body: await response.json(),
        };
      })
    );

    for (const { status, body } of results) {
      assert.equal(status, 200);
      assert.deepEqual(body.request.assignedWorker, {
        id: IDS.technician,
        name: 'Assigned Technician',
      });
      assert.equal(JSON.stringify(body).includes('email'), false);
      assert.equal(JSON.stringify(body).includes('phone'), false);
    }
  });
});

async function getDeniedDetailResponses() {
  const doc = createRequestDoc({
    id: IDS.request1,
    createdAt: '2026-12-31T06:00:00.000Z',
    assignedWorker: {
      _id: IDS.technician,
      fullName: 'Assigned Technician',
      role: 'technician',
    },
  });

  let results;
  await withReadApiServer([doc], async (baseUrl) => {
    results = await Promise.all(
      [IDS.anotherStudent, IDS.staff, IDS.unassignedTechnician].map(async (actorId) => {
        const response = await fetch(`${baseUrl}/api/requests/${IDS.request1}`, {
          headers: { Authorization: `Bearer ${actorId}` },
        });
        return {
          status: response.status,
          body: await response.json(),
        };
      })
    );
  });

  return results;
}

test('GET /api/requests/:id returns 403 FORBIDDEN to other students, staff, and unassigned technicians', async () => {
  const results = await getDeniedDetailResponses();

  assert.deepEqual(
    results.map(({ status, body }) => ({
      status,
      code: body.code,
    })),
    [IDS.anotherStudent, IDS.staff, IDS.unassignedTechnician].map(() => ({
      status: 403,
      code: 'FORBIDDEN',
    }))
  );
});

test('GET /api/requests/:id uses the contract FORBIDDEN message', {
  todo: 'The handler currently uses a different FORBIDDEN message.',
}, async () => {
  const results = await getDeniedDetailResponses();

  assert.deepEqual(
    results.map(({ body }) => body.message),
    [IDS.anotherStudent, IDS.staff, IDS.unassignedTechnician].map(
      () => 'You do not have permission for this action'
    )
  );
});
