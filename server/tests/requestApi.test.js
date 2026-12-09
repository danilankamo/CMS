import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { BUILDINGS, CATEGORIES } from '../constants.js';
import { createRequestController, formatRequestId } from '../controllers/requestController.js';
import { createProtectMiddleware, requireRole } from '../middleware/authMiddleware.js';
import { errorHandler } from '../middleware/errorMiddleware.js';
import { validateRequestPayload } from '../middleware/validateRequest.js';
import MaintenanceRequest from '../models/MaintenanceRequest.js';
import { createRequestRouter } from '../routes/requestRoutes.js';
import { signToken } from '../utils/jwt.js';

const TEST_SECRET = 'test-jwt-secret';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe('MaintenanceRequest Mongoose Model', () => {
  it('validates a complete request with valid category and location', async () => {
    const doc = new MaintenanceRequest({
      requestId: 'REQ-2026-00001',
      description: 'Fluorescent light is flickering in classroom 204',
      category: CATEGORIES[0],
      location: {
        building: BUILDINGS[0],
        floor: '2nd Floor',
        room: 'Room 204',
      },
      requester: new mongoose.Types.ObjectId(),
    });

    await doc.validate();
    assert.equal(doc.status, 'Submitted');
  });

  it('rejects an invalid category or building at schema level', async () => {
    const doc = new MaintenanceRequest({
      requestId: 'REQ-2026-00002',
      description: 'Broken window latch near the entrance',
      category: 'InvalidCategory',
      location: {
        building: 'Unknown Building',
      },
      requester: new mongoose.Types.ObjectId(),
    });

    await assert.rejects(
      () => doc.validate(),
      (err) => {
        assert.ok(err.errors.category);
        assert.ok(err.errors['location.building']);
        return true;
      }
    );
  });
});

describe('Server-side Request Validation', () => {
  it('accepts valid payload and trims category, building, and room', () => {
    const result = validateRequestPayload({
      description: '  Leaking pipe under the sink in restroom  ',
      category: 'Plumbing/Water',
      location: {
        building: 'Block B',
        room: '  102  ',
      },
    });

    assert.equal(result.isValid, true);
    assert.deepEqual(result.errors, {});
    assert.deepEqual(result.sanitized, {
      description: 'Leaking pipe under the sink in restroom',
      category: 'Plumbing/Water',
      location: {
        building: 'Block B',
        room: '102',
      },
    });
  });

  it('blocks submission when category or location.building is missing or invalid', () => {
    const missingResult = validateRequestPayload({
      description: 'Broken chair in lecture hall',
    });

    assert.equal(missingResult.isValid, false);
    assert.equal(missingResult.errors.category, 'Category is required');
    assert.equal(missingResult.errors['location.building'], 'Building is required');

    const invalidResult = validateRequestPayload({
      description: 'Short',
      category: 'Spacecraft',
      location: {
        building: 'Mars Base',
      },
    });

    assert.equal(invalidResult.isValid, false);
    assert.match(invalidResult.errors.description, /at least 10 characters/);
    assert.match(invalidResult.errors.category, /Category must be one of/);
    assert.match(invalidResult.errors['location.building'], /Building must be one of/);
  });
});

describe('Auth and Error Middleware', () => {
  const protect = createProtectMiddleware();

  it('rejects requests without a Bearer token with 401', () => {
    const req = { headers: {} };
    const res = createMockRes();
    let nextCalled = false;

    protect(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
  });

  it('attaches req.user for a valid JWT token', () => {
    process.env.JWT_SECRET = TEST_SECRET;
    const token = signToken(
      { id: 'user-123', name: 'Abebe', email: 'abebe@campus.edu', role: 'student' },
      TEST_SECRET
    );
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let nextCalled = false;

    protect(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.user, {
      id: 'user-123',
      name: 'Abebe',
      email: 'abebe@campus.edu',
      role: 'student',
    });
  });

  it('enforces role checks in requireRole middleware', () => {
    const guard = requireRole('admin', 'technician');
    const res = createMockRes();
    let nextCalled = false;

    guard({ user: { id: '1', role: 'student' } }, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);

    guard({ user: { id: '2', role: 'admin' } }, createMockRes(), () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });

  it('formats duplicate key and validation errors in errorHandler', () => {
    const dupRes = createMockRes();
    errorHandler({ code: 11000, keyPattern: { requestId: 1 } }, {}, dupRes, () => {});
    assert.equal(dupRes.statusCode, 409);
    assert.equal(dupRes.body.errors.requestId, 'requestId already exists');

    const valRes = createMockRes();
    errorHandler(
      { name: 'ValidationError', errors: { category: { message: 'Category is required' } } },
      {},
      valRes,
      () => {}
    );
    assert.equal(valRes.statusCode, 400);
    assert.equal(valRes.body.errors.category, 'Category is required');
  });
});

describe('Request API Endpoints (HTTP)', () => {
  let server;
  let baseUrl;
  let storedRequests;
  let seqCounter;

  before(async () => {
    process.env.JWT_SECRET = TEST_SECRET;
    storedRequests = [];
    seqCounter = 0;

    const fakeCounterModel = {
      async getNextSequence() {
        seqCounter += 1;
        return seqCounter;
      },
    };

    const fakeRequestModel = {
      async create(doc) {
        const saved = {
          id: `req-db-${storedRequests.length + 1}`,
          ...doc,
          createdAt: new Date().toISOString(),
        };
        storedRequests.push(saved);
        return saved;
      },
      find(filter) {
        const matches = storedRequests.filter((r) => r.requester === filter.requester);
        return {
          async sort() {
            return [...matches].reverse();
          },
        };
      },
    };

    const handlers = createRequestController({
      RequestModel: fakeRequestModel,
      CounterModel: fakeCounterModel,
      getYear: () => 2026,
    });

    const app = createApp({
      requestRouter: createRequestRouter({ handlers }),
    });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    storedRequests = [];
    seqCounter = 0;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /api/requests/options returns categories and campus buildings', async () => {
    const res = await fetch(`${baseUrl}/api/requests/options`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.success, true);
    assert.deepEqual(data.categories, CATEGORIES);
    assert.deepEqual(data.buildings, BUILDINGS);
  });

  it('POST /api/requests returns 401 when unauthenticated', async () => {
    const res = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: 'Broken door lock in dormitory room',
        category: 'Doors and Locks',
        location: { building: 'Student Dormitory 1', room: '305' },
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 401);
    assert.equal(data.success, false);
  });

  it('POST /api/requests returns 400 when category or location is invalid', async () => {
    const token = signToken({ id: 'user-1', role: 'student' }, TEST_SECRET);
    const res = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        description: 'Socket sparking near the whiteboard',
        category: 'NotARealCategory',
        location: { building: '' },
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 400);
    assert.equal(data.success, false);
    assert.equal(data.message, 'Validation failed');
    assert.ok(data.errors.category);
    assert.ok(data.errors['location.building']);
  });

  it('POST /api/requests saves category, location, and generated requestId with 201', async () => {
    const token = signToken({ id: 'user-1', role: 'student' }, TEST_SECRET);
    const res = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'Flickering classroom light',
        description: 'Bulb not working in classroom 204',
        category: 'Electrical/Lighting',
        location: {
          building: 'Block A',
          floor: '2',
          room: 'Room 204',
        },
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 201);
    assert.equal(data.success, true);
    assert.equal(data.request.requestId, formatRequestId(2026, 1));
    assert.equal(data.request.category, 'Electrical/Lighting');
    assert.deepEqual(data.request.location, {
      building: 'Block A',
      floor: '2',
      room: 'Room 204',
    });
    assert.equal(data.request.status, 'Submitted');
    assert.equal(data.request.requester, 'user-1');
  });

  it('GET /api/requests returns only the authenticated user requests', async () => {
    const token1 = signToken({ id: 'user-1', role: 'student' }, TEST_SECRET);
    const token2 = signToken({ id: 'user-2', role: 'staff' }, TEST_SECRET);

    await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token1}`,
      },
      body: JSON.stringify({
        description: 'Water leak in the second floor bathroom',
        category: 'Plumbing/Water',
        location: { building: 'Block C', room: '201' },
      }),
    });

    await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token2}`,
      },
      body: JSON.stringify({
        description: 'Wi-Fi router offline in staff office',
        category: 'Network/Internet',
        location: { building: 'Administration Building', room: '105' },
      }),
    });

    const res = await fetch(`${baseUrl}/api/requests`, {
      headers: { Authorization: `Bearer ${token1}` },
    });
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.requests.length, 1);
    assert.equal(data.requests[0].requester, 'user-1');
    assert.equal(data.requests[0].category, 'Plumbing/Water');
    assert.equal(data.requests[0].location.building, 'Block C');
  });
});
