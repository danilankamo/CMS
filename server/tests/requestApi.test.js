import assert from 'node:assert/strict';
import test from 'node:test';
import { CATEGORIES, BUILDINGS } from '../constants.js';
import { createProtectMiddleware } from '../middleware/authMiddleware.js';
import {
  createRequestHandler,
  generateRequestId,
  validateCreateRequest,
} from '../controllers/requestController.js';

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

// --- protect middleware tests ---

test('protect returns 401 when Authorization header is missing', async () => {
  const protect = createProtectMiddleware({ getSecret: () => 'secret' });
  const req = { headers: {} };
  const res = createMockRes();
  let nextCalled = false;

  await protect(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
});

test('protect returns 401 when Authorization header is not Bearer', async () => {
  const protect = createProtectMiddleware({ getSecret: () => 'secret' });
  const req = { headers: { authorization: 'Basic abc123' } };
  const res = createMockRes();
  let nextCalled = false;

  await protect(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
});

test('protect returns 401 when token verification fails', async () => {
  const protect = createProtectMiddleware({
    getSecret: () => 'secret',
    verifyToken: () => {
      throw new Error('invalid token');
    },
  });
  const req = { headers: { authorization: 'Bearer bad.token.value' } };
  const res = createMockRes();
  let nextCalled = false;

  await protect(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
});

test('protect returns 401 when user does not exist', async () => {
  const protect = createProtectMiddleware({
    getSecret: () => 'secret',
    verifyToken: () => ({ id: 'user-123' }),
    findUserById: async () => null,
  });
  const req = { headers: { authorization: 'Bearer valid.token' } };
  const res = createMockRes();
  let nextCalled = false;

  await protect(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
});

test('protect attaches user to req and calls next for a valid token', async () => {
  const user = { _id: 'user-123', email: 'student@aau.edu.et', role: 'student' };
  const protect = createProtectMiddleware({
    getSecret: () => 'secret',
    verifyToken: (token, secret) => {
      assert.equal(token, 'valid.token');
      assert.equal(secret, 'secret');
      return { id: 'user-123' };
    },
    findUserById: async (id) => {
      assert.equal(id, 'user-123');
      return user;
    },
  });
  const req = { headers: { authorization: 'Bearer valid.token' } };
  const res = createMockRes();
  let nextCalled = false;

  await protect(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.user, user);
});

// --- generateRequestId tests ---

test('generateRequestId formats a 5-digit zero-padded REQ-<year>-<seq> ID', async () => {
  let seq = 0;
  const fakeCounter = {
    async findOneAndUpdate(query, update, options) {
      assert.equal(query._id, 'request-2026');
      assert.equal(update.$inc.seq, 1);
      assert.equal(options.new, true);
      assert.equal(options.upsert, true);
      seq += 1;
      return { seq };
    },
  };

  assert.equal(await generateRequestId(fakeCounter, 2026), 'REQ-2026-00001');
  assert.equal(await generateRequestId(fakeCounter, 2026), 'REQ-2026-00002');
});

// --- validateCreateRequest tests ---

test('validateCreateRequest accepts valid payload with optional room', () => {
  const { errors, data } = validateCreateRequest({
    description: '  Leaking pipe under the sink in restroom  ',
    category: CATEGORIES[0],
    location: {
      building: BUILDINGS[0],
      room: ' 204 ',
    },
  });

  assert.deepEqual(errors, {});
  assert.deepEqual(data, {
    description: 'Leaking pipe under the sink in restroom',
    category: CATEGORIES[0],
    location: {
      building: BUILDINGS[0],
      room: '204',
    },
  });
});

test('validateCreateRequest omits blank room and accepts missing room', () => {
  const { errors, data } = validateCreateRequest({
    description: 'Main hallway light is flickering constantly',
    category: CATEGORIES[1],
    location: {
      building: BUILDINGS[1],
      room: '   ',
    },
  });

  assert.deepEqual(errors, {});
  assert.deepEqual(data.location, { building: BUILDINGS[1] });
});

test('validateCreateRequest rejects missing or invalid description, category, and building', () => {
  const { errors } = validateCreateRequest({
    description: 'short',
    category: 'Unknown Category',
    location: {
      building: 'Unknown Building',
    },
  });

  assert.ok(errors.description);
  assert.ok(errors.category);
  assert.ok(errors['location.building']);
});

test('validateCreateRequest rejects missing location object', () => {
  const { errors } = validateCreateRequest({
    description: 'Broken door lock on classroom entrance',
    category: CATEGORIES[3],
  });

  assert.equal(errors['location.building'], 'Building is required');
});

// --- createRequest controller tests ---

test('createRequest saves request with generated requestId and returns 201', async () => {
  let createdPayload = null;
  const createdDoc = {
    _id: 'req-mongo-1',
    requestId: 'REQ-2026-00001',
    description: 'Broken power socket in computer lab',
    category: CATEGORIES[1],
    location: { building: BUILDINGS[0], room: '101' },
    status: 'Submitted',
    requester: 'user-123',
    createdAt: '2026-12-10T12:00:00.000Z',
  };

  const createRequest = createRequestHandler({
    generateId: async () => 'REQ-2026-00001',
    MaintenanceRequestModel: {
      async create(payload) {
        createdPayload = payload;
        return createdDoc;
      },
    },
  });

  const req = {
    user: { _id: 'user-123' },
    body: {
      description: 'Broken power socket in computer lab',
      category: CATEGORIES[1],
      location: { building: BUILDINGS[0], room: '101' },
    },
  };
  const res = createMockRes();
  let nextErr = null;

  await createRequest(req, res, (err) => {
    nextErr = err;
  });

  assert.equal(nextErr, null);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.request.requestId, 'REQ-2026-00001');
  assert.equal(res.body.request.category, CATEGORIES[1]);
  assert.deepEqual(res.body.request.location, { building: BUILDINGS[0], room: '101' });
  assert.equal(createdPayload.requester, 'user-123');
});

test('createRequest returns 400 with field errors when validation fails', async () => {
  let createCalled = false;
  const createRequest = createRequestHandler({
    MaintenanceRequestModel: {
      async create() {
        createCalled = true;
      },
    },
  });

  const req = {
    user: { _id: 'user-123' },
    body: {
      description: '',
      category: '',
      location: {},
    },
  };
  const res = createMockRes();

  await createRequest(req, res, () => {});

  assert.equal(createCalled, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, 'Validation failed');
  assert.ok(res.body.errors.description);
  assert.ok(res.body.errors.category);
  assert.ok(res.body.errors['location.building']);
});

test('createRequest forwards unexpected errors to next', async () => {
  const dbError = new Error('Database connection lost');
  const createRequest = createRequestHandler({
    generateId: async () => 'REQ-2026-00001',
    MaintenanceRequestModel: {
      async create() {
        throw dbError;
      },
    },
  });

  const req = {
    user: { _id: 'user-123' },
    body: {
      description: 'Broken chair in lecture hall 2',
      category: CATEGORIES[2],
      location: { building: BUILDINGS[2] },
    },
  };
  const res = createMockRes();
  let forwardedError = null;

  await createRequest(req, res, (err) => {
    forwardedError = err;
  });

  assert.equal(forwardedError, dbError);
});
