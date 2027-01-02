import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { CAMPUS_AREAS, CATEGORIES, BUILDINGS, PHOTO_MAX_SIZE_BYTES } from '../constants.js';
import MaintenanceRequest from '../models/MaintenanceRequest.js';
import { StorageError } from '../services/photoStorage.js';
import { createProtectMiddleware } from '../middleware/authMiddleware.js';
import {
  createAssignmentHandler,
  createGetMyRequestsHandler,
  createGetRequestDetailHandler,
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
    title: '  Restroom sink leak  ',
    description: '  Leaking pipe under the sink in restroom  ',
    category: CATEGORIES[0],
    location: {
      campusArea: CAMPUS_AREAS[0],
      building: BUILDINGS[0],
      room: ' 204 ',
    },
  });

  assert.deepEqual(errors, {});
  assert.deepEqual(data, {
    title: 'Restroom sink leak',
    description: 'Leaking pipe under the sink in restroom',
    category: CATEGORIES[0],
    location: {
      campusArea: CAMPUS_AREAS[0],
      building: BUILDINGS[0],
      room: '204',
    },
  });
});

test('validateCreateRequest omits blank room and accepts missing room', () => {
  const { errors, data } = validateCreateRequest({
    title: 'Flickering hallway light',
    description: 'Main hallway light is flickering constantly',
    category: CATEGORIES[1],
    location: {
      campusArea: CAMPUS_AREAS[0],
      building: BUILDINGS[1],
      room: '   ',
    },
  });

  assert.deepEqual(errors, {});
  assert.deepEqual(data.location, { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[1] });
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
  assert.ok(errors['location.campusArea']);
  assert.ok(errors['location.building']);
});

test('validateCreateRequest rejects missing location object', () => {
  const { errors } = validateCreateRequest({
    title: 'Broken entrance lock',
    description: 'Broken door lock on classroom entrance',
    category: CATEGORIES[3],
  });

  assert.equal(errors['location.campusArea'], 'Campus area is required');
  assert.equal(errors['location.building'], 'Building is required');
});

test('validateCreateRequest requires floor and room only for dormitory buildings', () => {
  const basePayload = {
    title: 'Dormitory water leak',
    description: 'Water is leaking near the dormitory bathroom',
    category: CATEGORIES[0],
    location: {
      campusArea: CAMPUS_AREAS[0],
      building: '4 Kilo Male Dormitory - Block A',
    },
  };

  const missingDormitoryLocation = validateCreateRequest(basePayload);
  assert.equal(missingDormitoryLocation.errors['location.floor'], 'Floor is required for dormitories');
  assert.equal(
    missingDormitoryLocation.errors['location.room'],
    'Room or dorm number is required for dormitories'
  );

  const nonDormitory = validateCreateRequest({
    ...basePayload,
    location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0] },
  });
  assert.deepEqual(nonDormitory.errors, {});
});

// --- createRequest controller tests ---

test('createRequest saves request with generated requestId and returns 201', async () => {
  let createdPayload = null;
  const createdDoc = {
    _id: 'req-mongo-1',
    requestId: 'REQ-2026-00001',
    title: 'Broken computer lab socket',
    description: 'Broken power socket in computer lab',
    category: CATEGORIES[1],
    location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0], floor: '1', room: '101' },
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
      title: 'Broken computer lab socket',
      description: 'Broken power socket in computer lab',
      category: CATEGORIES[1],
      location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0], floor: '1', room: '101' },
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
  assert.equal(res.body.request.title, 'Broken computer lab socket');
  assert.equal(res.body.request.category, CATEGORIES[1]);
  assert.deepEqual(res.body.request.location, {
    campusArea: CAMPUS_AREAS[0],
    building: BUILDINGS[0],
    floor: '1',
    room: '101',
  });
  assert.equal(createdPayload.title, 'Broken computer lab socket');
  assert.deepEqual(createdPayload.location, {
    campusArea: CAMPUS_AREAS[0],
    building: BUILDINGS[0],
    floor: '1',
    room: '101',
  });
  assert.equal(createdPayload.statusHistory[0].newStatus, 'Submitted');
  assert.equal(createdPayload.requester, 'user-123');
});

test('createRequest payload passes real Mongoose validation with Sprint 2 fields', async () => {
  let validatedRequest;
  const requester = new mongoose.Types.ObjectId();
  const createRequest = createRequestHandler({
    generateId: async () => 'REQ-2026-00110',
    MaintenanceRequestModel: {
      async create(payload) {
        validatedRequest = new MaintenanceRequest(payload);
        await validatedRequest.validate();
        return validatedRequest;
      },
    },
  });

  const req = {
    user: { _id: requester },
    body: {
      title: 'Broken light in lecture hall',
      description: 'The main light is broken in the lecture hall',
      category: CATEGORIES[1],
      location: {
        campusArea: CAMPUS_AREAS[0],
        building: BUILDINGS[0],
        floor: '2',
        room: '204',
      },
    },
  };
  const res = createMockRes();

  await createRequest(req, res, (error) => {
    throw error;
  });

  assert.equal(res.statusCode, 201);
  assert.equal(validatedRequest.title, req.body.title);
  assert.deepEqual(validatedRequest.location.toObject(), req.body.location);
  assert.equal(String(validatedRequest.requester), String(requester));
  assert.equal(validatedRequest.status, 'Submitted');
  assert.equal(validatedRequest.statusHistory[0].newStatus, 'Submitted');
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
      title: '',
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
  assert.ok(res.body.errors.title);
  assert.ok(res.body.errors.category);
  assert.ok(res.body.errors['location.campusArea']);
  assert.ok(res.body.errors['location.building']);
});

test('createRequest rejects a building outside the selected campus area', async () => {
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
      title: 'Broken classroom light',
      description: 'The light is broken in the classroom',
      category: CATEGORIES[0],
      location: {
        campusArea: CAMPUS_AREAS[1],
        building: BUILDINGS[0],
      },
    },
  };
  const res = createMockRes();

  await createRequest(req, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.equal(
    res.body.errors['location.building'],
    'Building must be in the selected campus area'
  );
  assert.equal(createCalled, false);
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
      title: 'Broken classroom chair',
      description: 'Broken chair in lecture hall 2',
      category: CATEGORIES[2],
      location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[2] },
    },
  };
  const res = createMockRes();
  let forwardedError = null;

  await createRequest(req, res, (err) => {
    forwardedError = err;
  });

  assert.equal(forwardedError, dbError);
});

// --- photo integration & schema tests ---

test('MaintenanceRequest schema accepts omitted photo, valid photo, and rejects invalid photo metadata', async () => {
  const baseDoc = {
    requestId: 'REQ-2026-00010',
    title: 'Water leak near entrance',
    description: 'Water pipe leaking near the entrance',
    category: CATEGORIES[0],
    location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0], room: '101' },
    requester: new mongoose.Types.ObjectId(),
  };

  const withoutPhoto = new MaintenanceRequest(baseDoc);
  assert.equal(withoutPhoto.photo, null);
  await withoutPhoto.validate();

  const withPhoto = new MaintenanceRequest({
    ...baseDoc,
    photo: {
      url: '/api/requests/676f1a2b3c4d5e6f7a8b9c0d/photo',
      storageKey: 'uuid-123.jpg',
      mimeType: 'image/jpeg',
      size: 2048,
      originalName: 'pipe.jpg',
    },
  });
  await withPhoto.validate();
  assert.equal(withPhoto.photo.storageKey, 'uuid-123.jpg');
  assert.ok(withPhoto.photo.uploadedAt instanceof Date);

  const invalidPhoto = new MaintenanceRequest({
    ...baseDoc,
    photo: {
      url: '/api/requests/676f1a2b3c4d5e6f7a8b9c0d/photo',
      mimeType: 'image/gif',
      size: PHOTO_MAX_SIZE_BYTES + 1,
      originalName: 'bad.gif',
    },
  });
  await assert.rejects(invalidPhoto.validate(), (err) => {
    assert.ok(err.errors['photo.storageKey']);
    assert.ok(err.errors['photo.mimeType']);
    assert.ok(err.errors['photo.size']);
    return true;
  });
});

test('MaintenanceRequest schema validates Sprint 2 fields and defaults', async () => {
  const requester = new mongoose.Types.ObjectId();
  const assignedWorker = new mongoose.Types.ObjectId();
  const noteAuthor = new mongoose.Types.ObjectId();
  const request = new MaintenanceRequest({
    requestId: 'REQ-2026-00011',
    title: '  Water leak  ',
    description: 'Water pipe leaking near the entrance',
    category: CATEGORIES[0],
    location: {
      campusArea: CAMPUS_AREAS[0],
      building: BUILDINGS[0],
    },
    requester,
    assignedWorker,
    rejectionReason: '  Not applicable  ',
    notes: [{ text: '  Checked the pipe  ', author: noteAuthor }],
    statusHistory: [{ newStatus: 'Submitted', changedBy: requester }],
  });

  await request.validate();

  assert.equal(request.title, 'Water leak');
  assert.equal(request.location.floor, undefined);
  assert.equal(request.location.room, undefined);
  assert.equal(request.status, 'Submitted');
  assert.equal(String(request.assignedWorker), String(assignedWorker));
  assert.equal(request.rejectionReason, 'Not applicable');
  assert.equal(request.notes[0].text, 'Checked the pipe');
  assert.ok(request.notes[0].createdAt instanceof Date);
  assert.equal(request.statusHistory[0].oldStatus, null);
  assert.equal(request.statusHistory[0].newStatus, 'Submitted');
  assert.ok(request.statusHistory[0].changedAt instanceof Date);

  const invalid = new MaintenanceRequest({
    requestId: 'REQ-2026-00012',
    title: 'T'.repeat(101),
    description: 'Water pipe leaking near the entrance',
    category: CATEGORIES[0],
    location: {
      campusArea: 'Unknown area',
      building: BUILDINGS[0],
      floor: 'F'.repeat(11),
      room: 'R'.repeat(21),
    },
    status: 'Unknown status',
    requester,
    notes: [{ text: '', author: noteAuthor }],
    statusHistory: [{ newStatus: 'Unknown status', changedBy: requester }],
  });

  await assert.rejects(invalid.validate(), (error) => {
    assert.ok(error.errors.title);
    assert.ok(error.errors['location.campusArea']);
    assert.ok(error.errors['location.floor']);
    assert.ok(error.errors['location.room']);
    assert.ok(error.errors.status);
    assert.ok(error.errors['notes.0.text']);
    assert.ok(error.errors['statusHistory.0.newStatus']);
    return true;
  });
});

test('createRequest validates body before uploading photo and skips storage on invalid input', async () => {
  let uploadCalled = false;
  let createCalled = false;

  const createRequest = createRequestHandler({
    uploadPhoto: async () => {
      uploadCalled = true;
      return { storageKey: 'should-not-upload.jpg' };
    },
    MaintenanceRequestModel: {
      async create() {
        createCalled = true;
      },
    },
  });

  const req = {
    user: { _id: 'user-123' },
    file: { originalname: 'leak.jpg', mimetype: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) },
    body: { description: 'short', category: 'Bad', location: {} },
  };
  const res = createMockRes();

  await createRequest(req, res, () => {});

  assert.equal(uploadCalled, false);
  assert.equal(createCalled, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, 'VALIDATION_ERROR');
});

test('createRequest uploads photo, saves metadata, and omits storageKey from response', async () => {
  const fixedDocId = '676f1a2b3c4d5e6f7a8b9c0d';
  let uploadArgs = null;
  let createdPayload = null;

  const createRequest = createRequestHandler({
    generateDocId: () => fixedDocId,
    generateId: async () => 'REQ-2026-00055',
    uploadPhoto: async (file, options) => {
      uploadArgs = { file, options };
      return {
        url: null,
        storageKey: 'opaque-uuid.jpg',
        mimeType: 'image/jpeg',
        size: 1234,
        originalName: 'leak.jpg',
        uploadedAt: new Date('2026-12-29T06:00:00.000Z'),
      };
    },
    MaintenanceRequestModel: {
      async create(payload) {
        createdPayload = payload;
        return {
          ...payload,
          status: 'Submitted',
          createdAt: '2026-12-29T06:00:00.000Z',
          updatedAt: '2026-12-29T06:00:00.000Z',
        };
      },
    },
  });

  const req = {
    user: { _id: 'user-123' },
    file: { originalname: 'leak.jpg', mimetype: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) },
    body: {
      title: 'Leaking water pipe',
      description: 'Leaking water pipe beneath the sink',
      category: CATEGORIES[0],
      location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0], room: '204' },
    },
  };
  const res = createMockRes();
  let nextErr = null;

  await createRequest(req, res, (err) => {
    nextErr = err;
  });

  assert.equal(nextErr, null);
  assert.equal(res.statusCode, 201);
  assert.equal(uploadArgs.options.requestId, fixedDocId);
  assert.equal(createdPayload._id, fixedDocId);
  assert.equal(createdPayload.photo.storageKey, 'opaque-uuid.jpg');
  assert.equal(createdPayload.photo.url, `/api/requests/${fixedDocId}/photo`);
  assert.deepEqual(res.body.request.photo, {
    url: `/api/requests/${fixedDocId}/photo`,
    mimeType: 'image/jpeg',
    size: 1234,
    originalName: 'leak.jpg',
  });
  assert.equal('storageKey' in res.body.request.photo, false);
});

test('createRequest returns 502/503 without saving request when photo storage fails', async () => {
  for (const [statusCode, code] of [
    [502, 'PHOTO_STORAGE_ERROR'],
    [503, 'SERVICE_UNAVAILABLE'],
  ]) {
    let generateIdCalled = false;
    let createCalled = false;

    const createRequest = createRequestHandler({
      generateId: async () => {
        generateIdCalled = true;
        return 'REQ-2026-00099';
      },
      uploadPhoto: async () => {
        throw new StorageError({ statusCode, code, message: `Storage failed (${statusCode})` });
      },
      MaintenanceRequestModel: {
        async create() {
          createCalled = true;
        },
      },
    });

    const req = {
      user: { _id: 'user-123' },
      file: { originalname: 'leak.jpg', mimetype: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) },
      body: {
        title: 'Leaking water pipe',
        description: 'Leaking water pipe beneath the sink',
        category: CATEGORIES[0],
        location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0] },
      },
    };
    const res = createMockRes();
    let nextErr = null;

    await createRequest(req, res, (err) => {
      nextErr = err;
    });

    assert.equal(nextErr, null);
    assert.equal(generateIdCalled, false);
    assert.equal(createCalled, false);
    assert.equal(res.statusCode, statusCode);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, code);
  }
});

test('createRequest cleans up uploaded photo if DB save fails', async () => {
  const dbError = new Error('Mongo write failed');
  const deletedKeys = [];

  const createRequest = createRequestHandler({
    generateDocId: () => '676f1a2b3c4d5e6f7a8b9c0d',
    generateId: async () => 'REQ-2026-00077',
    uploadPhoto: async () => ({
      url: '/api/requests/676f1a2b3c4d5e6f7a8b9c0d/photo',
      storageKey: 'orphan-123.jpg',
      mimeType: 'image/jpeg',
      size: 512,
      originalName: 'leak.jpg',
    }),
    deletePhoto: async (key) => {
      deletedKeys.push(key);
      throw new Error('cleanup also failed');
    },
    MaintenanceRequestModel: {
      async create() {
        throw dbError;
      },
    },
  });

  const req = {
    user: { _id: 'user-123' },
    file: { originalname: 'leak.jpg', mimetype: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) },
    body: {
      title: 'Leaking water pipe',
      description: 'Leaking water pipe beneath the sink',
      category: CATEGORIES[0],
      location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0] },
    },
  };
  const res = createMockRes();
  let forwardedError = null;

  await createRequest(req, res, (err) => {
    forwardedError = err;
  });

  assert.deepEqual(deletedKeys, ['orphan-123.jpg']);
  assert.equal(forwardedError, dbError);
});

test('createRequest skips photo storage and sets photo to null when no file is attached', async () => {
  let uploadCalled = false;
  let createdPayload = null;

  const createRequest = createRequestHandler({
    generateId: async () => 'REQ-2026-00088',
    uploadPhoto: async () => {
      uploadCalled = true;
    },
    MaintenanceRequestModel: {
      async create(payload) {
        createdPayload = payload;
        return { _id: 'req-no-photo', ...payload, status: 'Submitted', createdAt: '2026-12-29T06:00:00.000Z' };
      },
    },
  });

  const req = {
    user: { _id: 'user-123' },
    body: {
      title: 'Broken lecture hall chair',
      description: 'Broken chair in lecture hall 2',
      category: CATEGORIES[2],
      location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[2] },
    },
  };
  const res = createMockRes();

  await createRequest(req, res, () => {});

  assert.equal(uploadCalled, false);
  assert.equal(createdPayload.photo, null);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.request.photo, null);
});

test('createRequest maps unexpected storage errors to 502 and timeouts to 503 without saving or leaking internals', async () => {
  // 1. Plain adapter error -> 502 PHOTO_STORAGE_ERROR
  let createCalled = false;
  const createOnCrash = createRequestHandler({
    generateId: async () => {
      createCalled = true;
      return 'REQ-2026-00101';
    },
    uploadPhoto: async () => {
      throw new Error('SECRET_CREDENTIAL_LEAK in upstream SDK');
    },
    MaintenanceRequestModel: {
      async create() {
        createCalled = true;
      },
    },
  });

  const baseReq = {
    user: { _id: 'user-123' },
    file: { originalname: 'leak.jpg', mimetype: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) },
    body: {
      title: 'Leaking water pipe',
      description: 'Leaking water pipe beneath the sink',
      category: CATEGORIES[0],
      location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0] },
    },
  };
  const res502 = createMockRes();
  await createOnCrash(baseReq, res502, () => {});

  assert.equal(createCalled, false);
  assert.equal(res502.statusCode, 502);
  assert.equal(res502.body.success, false);
  assert.equal(res502.body.code, 'PHOTO_STORAGE_ERROR');
  assert.equal(JSON.stringify(res502.body).includes('SECRET_CREDENTIAL_LEAK'), false);
  assert.equal('stack' in res502.body, false);

  // 2. Network timeout code -> 503 SERVICE_UNAVAILABLE
  const createOnNetTimeout = createRequestHandler({
    uploadPhoto: async () => {
      const err = new Error('connect ETIMEDOUT 10.0.0.5');
      err.code = 'ETIMEDOUT';
      throw err;
    },
    MaintenanceRequestModel: {
      async create() {
        createCalled = true;
      },
    },
  });

  const resNetTimeout = createMockRes();
  await createOnNetTimeout(baseReq, resNetTimeout, () => {});
  assert.equal(createCalled, false);
  assert.equal(resNetTimeout.statusCode, 503);
  assert.equal(resNetTimeout.body.code, 'SERVICE_UNAVAILABLE');
  assert.equal(JSON.stringify(resNetTimeout.body).includes('10.0.0.5'), false);

  // 3. Slow upload exceeding uploadTimeoutMs -> 503 immediately + late orphan cleanup
  const deletedLateKeys = [];
  const createOnSlowUpload = createRequestHandler({
    uploadTimeoutMs: 25,
    uploadPhoto: () =>
      new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            url: '/api/requests/late/photo',
            storageKey: 'late-orphan.jpg',
            mimeType: 'image/jpeg',
            size: 100,
            originalName: 'leak.jpg',
          });
        }, 60);
      }),
    deletePhoto: async (key) => {
      deletedLateKeys.push(key);
    },
    MaintenanceRequestModel: {
      async create() {
        createCalled = true;
      },
    },
  });

  const resSlow = createMockRes();
  await createOnSlowUpload(baseReq, resSlow, () => {});
  assert.equal(createCalled, false);
  assert.equal(resSlow.statusCode, 503);
  assert.equal(resSlow.body.code, 'SERVICE_UNAVAILABLE');

  await new Promise((resolve) => setTimeout(resolve, 90));
  assert.deepEqual(deletedLateKeys, ['late-orphan.jpg']);
});

test('createRequest cleans up photo when generateId or DB ValidationError fails, and keeps photo after successful save', async () => {
  const baseReq = {
    user: { _id: 'user-123' },
    file: { originalname: 'leak.jpg', mimetype: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) },
    body: {
      title: 'Leaking water pipe',
      description: 'Leaking water pipe beneath the sink',
      category: CATEGORIES[0],
      location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0] },
    },
  };

  // 1. generateId throws after upload succeeds -> deletePhoto called, create never called
  const deletedOnCounterFail = [];
  let createCalled = false;
  const counterErr = new Error('Counter failed');
  const createCounterFail = createRequestHandler({
    generateDocId: () => '676f1a2b3c4d5e6f7a8b9c0d',
    generateId: async () => {
      throw counterErr;
    },
    uploadPhoto: async () => ({
      url: '/api/requests/676f1a2b3c4d5e6f7a8b9c0d/photo',
      storageKey: 'counter-fail.jpg',
      mimeType: 'image/jpeg',
      size: 200,
      originalName: 'leak.jpg',
    }),
    deletePhoto: async (key) => {
      deletedOnCounterFail.push(key);
    },
    MaintenanceRequestModel: {
      async create() {
        createCalled = true;
      },
    },
  });
  let forwarded = null;
  await createCounterFail(baseReq, createMockRes(), (err) => {
    forwarded = err;
  });
  assert.equal(createCalled, false);
  assert.deepEqual(deletedOnCounterFail, ['counter-fail.jpg']);
  assert.equal(forwarded, counterErr);

  // 2. Mongoose ValidationError after upload + cleanup failure -> still returns 400 VALIDATION_ERROR
  const deletedOnValidationFail = [];
  const createValidationFail = createRequestHandler({
    generateDocId: () => '676f1a2b3c4d5e6f7a8b9c0d',
    generateId: async () => 'REQ-2026-00102',
    uploadPhoto: async () => ({
      url: '/api/requests/676f1a2b3c4d5e6f7a8b9c0d/photo',
      storageKey: 'validation-fail.jpg',
      mimeType: 'image/jpeg',
      size: 200,
      originalName: 'leak.jpg',
    }),
    deletePhoto: async (key) => {
      deletedOnValidationFail.push(key);
      throw new Error('delete failed too');
    },
    MaintenanceRequestModel: {
      async create() {
        const err = new Error('Validation failed');
        err.name = 'ValidationError';
        err.errors = { category: { message: 'Invalid category' } };
        throw err;
      },
    },
  });
  const res400 = createMockRes();
  await createValidationFail(baseReq, res400, () => {});
  assert.deepEqual(deletedOnValidationFail, ['validation-fail.jpg']);
  assert.equal(res400.statusCode, 400);
  assert.equal(res400.body.code, 'VALIDATION_ERROR');
  assert.equal(res400.body.errors.category, 'Invalid category');

  // 3. Error AFTER create() succeeds -> must NOT delete saved photo
  const deletedAfterSave = [];
  const createFormatFail = createRequestHandler({
    generateDocId: () => '676f1a2b3c4d5e6f7a8b9c0d',
    generateId: async () => 'REQ-2026-00103',
    uploadPhoto: async () => ({
      url: '/api/requests/676f1a2b3c4d5e6f7a8b9c0d/photo',
      storageKey: 'saved-keep.jpg',
      mimeType: 'image/jpeg',
      size: 200,
      originalName: 'leak.jpg',
    }),
    deletePhoto: async (key) => {
      deletedAfterSave.push(key);
    },
    MaintenanceRequestModel: {
      async create() {
        // Missing location triggers TypeError inside formatRequest after save
        return { _id: '676f1a2b3c4d5e6f7a8b9c0d', requestId: 'REQ-2026-00103' };
      },
    },
  });
  let postSaveError = null;
  await createFormatFail(baseReq, createMockRes(), (err) => {
    postSaveError = err;
  });
  assert.ok(postSaveError);
  assert.deepEqual(deletedAfterSave, []);
});

test('GET /api/requests/mine filters to the requester and paginates newest-first results', async () => {
  const handler = createGetMyRequestsHandler({
    MaintenanceRequestModel: {
      find(filter) {
        assert.equal(String(filter.requester), '676f1a2b3c4d5e6f7a8b9c01');
        return {
          sort() { return this; },
          skip() { return this; },
          limit() { return Promise.resolve([]); },
        };
      },
      async countDocuments() {
        return 0;
      },
    },
  });
  const res = createMockRes();

  await handler({
    user: { _id: '676f1a2b3c4d5e6f7a8b9c01', role: 'student' },
    query: { page: '1', limit: '20' },
  }, res, () => {});

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.requests, []);
  assert.deepEqual(res.body.pagination, {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
});

test('GET /api/requests/mine rejects invalid pagination instead of normalizing it', async () => {
  const invalidCases = [
    [{ page: '0' }, 'page'],
    [{ page: '-1' }, 'page'],
    [{ page: 'abc' }, 'page'],
    [{ page: '1.5' }, 'page'],
    [{ limit: '0' }, 'limit'],
    [{ limit: '-1' }, 'limit'],
    [{ limit: '21' }, 'limit'],
    [{ limit: 'abc' }, 'limit'],
  ];

  for (const [query, field] of invalidCases) {
    let findCalled = false;
    const handler = createGetMyRequestsHandler({
      MaintenanceRequestModel: {
        find() {
          findCalled = true;
          throw new Error('Invalid pagination should not query requests');
        },
      },
    });
    const res = createMockRes();

    await handler(
      { user: { _id: '676f1a2b3c4d5e6f7a8b9c01', role: 'student' }, query },
      res,
      (error) => {
        throw error;
      }
    );

    assert.equal(res.statusCode, 400, JSON.stringify(query));
    assert.equal(res.body.code, 'VALIDATION_ERROR');
    assert.ok(res.body.errors[field], JSON.stringify(query));
    assert.equal(findCalled, false, JSON.stringify(query));
  }
});

test('GET /api/requests/:id denies a requester viewing another user request', async () => {
  const handler = createGetRequestDetailHandler({
    MaintenanceRequestModel: {
      async findById() {
        return {
          _id: '676f1a2b3c4d5e6f7a8b9c02',
          requester: '676f1a2b3c4d5e6f7a8b9c03',
          assignedWorker: null,
          location: { building: BUILDINGS[0] },
        };
      },
    },
  });
  const res = createMockRes();

  await handler({
    user: { _id: '676f1a2b3c4d5e6f7a8b9c01', role: 'student' },
    params: { id: '676f1a2b3c4d5e6f7a8b9c02' },
  }, res, () => {});

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, 'FORBIDDEN');
  assert.equal(res.body.message, 'You do not have permission for this action');
});

test('assignment API assigns a Submitted request to an active technician', async () => {
  const requestId = '676f1a2b3c4d5e6f7a8b9c02';
  const existing = {
    _id: requestId,
    requestId: 'REQ-2026-00100',
    title: 'Broken door',
    description: 'Broken door in classroom',
    category: CATEGORIES[3],
    location: { campusArea: CAMPUS_AREAS[0], building: BUILDINGS[0] },
    requester: '676f1a2b3c4d5e6f7a8b9c01',
    status: 'Submitted',
    assignedWorker: null,
    assignmentHistory: [],
  };
  let updatePayload = null;
  const handler = createAssignmentHandler({
    MaintenanceRequestModel: {
      async findById(id) {
        assert.equal(id, requestId);
        return existing;
      },
      async findOneAndUpdate(filter, update) {
        assert.equal(filter.status, 'Submitted');
        updatePayload = update;
        return { ...existing, ...update.$set, statusHistory: [] };
      },
    },
    UserModel: {
      async findById() {
        return {
          _id: '676f1a2b3c4d5e6f7a8b9c04',
          role: 'technician',
          isActive: true,
        };
      },
    },
  });
  const res = createMockRes();

  await handler({
    user: { _id: '676f1a2b3c4d5e6f7a8b9c05', role: 'admin' },
    params: { id: requestId },
    body: { workerId: '676f1a2b3c4d5e6f7a8b9c04' },
  }, res, () => {});

  assert.equal(res.statusCode, 200);
  assert.equal(updatePayload.$set.status, 'Assigned');
  assert.equal(String(updatePayload.$set.assignedWorker), '676f1a2b3c4d5e6f7a8b9c04');
  assert.equal(updatePayload.$push.statusHistory.newStatus, 'Assigned');
});
