import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { createApp } from '../app.js';
import { CATEGORIES, BUILDINGS } from '../constants.js';
import { createProtectMiddleware } from '../middleware/authMiddleware.js';
import { createRequestHandler } from '../controllers/requestController.js';
import { createAuthHandlers } from '../controllers/authController.js';

async function startTestServer(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

test('HTTP routes: health check, protected request creation, and 401/400 handling', async () => {
  const protect = createProtectMiddleware({
    getSecret: () => 'test-secret',
    verifyToken: (token) => {
      if (token !== 'valid-jwt') throw new Error('bad token');
      return { id: 'user-101' };
    },
    findUserById: async (id) => ({ _id: id, fullName: 'Test User', email: 't@aau.edu.et', role: 'student' }),
  });

  const createRequest = createRequestHandler({
    generateId: async () => 'REQ-2026-00042',
    MaintenanceRequestModel: {
      async create(payload) {
        return {
          _id: 'req-doc-1',
          ...payload,
          status: 'Submitted',
          createdAt: '2026-12-20T00:00:00.000Z',
        };
      },
    },
  });

  const authHandlers = createAuthHandlers({
    UserModel: {
      async findOne() {
        return null;
      },
    },
  });

  const authRouter = express.Router();
  authRouter.post('/login', authHandlers.login);
  authRouter.get('/me', protect, authHandlers.getCurrentUser);

  const requestRouter = express.Router();
  requestRouter.post('/', protect, createRequest);

  const app = createApp({ authRouter, requestRouter });
  const srv = await startTestServer(app);

  try {
    // 1. Health check
    const healthRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(healthRes.status, 200);
    assert.equal(await healthRes.text(), 'CMS API is running');

    // 2. Unauthenticated POST /api/requests returns 401
    const unauthRes = await fetch(`${srv.baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(unauthRes.status, 401);

    // 3. Invalid payload with valid token returns 400
    const badReqRes = await fetch(`${srv.baseUrl}/api/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-jwt',
      },
      body: JSON.stringify({ description: 'short', category: 'Bad', location: {} }),
    });
    assert.equal(badReqRes.status, 400);
    const badBody = await badReqRes.json();
    assert.equal(badBody.success, false);
    assert.ok(badBody.errors.description);
    assert.ok(badBody.errors.category);
    assert.ok(badBody.errors['location.building']);

    // 4. Valid payload with valid token returns 201 and generated requestId
    const okRes = await fetch(`${srv.baseUrl}/api/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-jwt',
      },
      body: JSON.stringify({
        description: 'Water pipe leaking near the entrance',
        category: CATEGORIES[0],
        location: { building: BUILDINGS[0], room: '102' },
      }),
    });
    assert.equal(okRes.status, 201);
    const okBody = await okRes.json();
    assert.equal(okBody.success, true);
    assert.equal(okBody.request.requestId, 'REQ-2026-00042');
    assert.equal(okBody.request.requester, 'user-101');

    // 5. GET /api/auth/me with valid token returns 200
    const meRes = await fetch(`${srv.baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer valid-jwt' },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.id, 'user-101');
  } finally {
    await srv.close();
  }
});
