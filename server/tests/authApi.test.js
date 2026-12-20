import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthHandlers } from '../controllers/authController.js';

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

// --- register tests ---

test('register creates a student user, hashes password, and returns 201 with token', async () => {
  let savedPayload = null;
  const createdUser = {
    _id: 'user-1',
    fullName: 'Abebe Bikila',
    email: 'abebe@aau.edu.et',
    role: 'student',
  };

  const { register } = createAuthHandlers({
    UserModel: {
      async findOne() {
        return null;
      },
      async create(payload) {
        savedPayload = payload;
        return createdUser;
      },
    },
    hashPassword: async (pw) => `hashed:${pw}`,
    signToken: (user) => `token-for-${user._id}`,
  });

  const req = {
    body: {
      name: 'Abebe Bikila',
      email: 'ABEBE@AAU.EDU.ET',
      password: 'Password1',
      role: 'student',
    },
  };
  const res = createMockRes();
  let nextErr = null;

  await register(req, res, (err) => {
    nextErr = err;
  });

  assert.equal(nextErr, null);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.token, 'token-for-user-1');
  assert.deepEqual(res.body.user, {
    id: 'user-1',
    name: 'Abebe Bikila',
    email: 'abebe@aau.edu.et',
    role: 'student',
  });
  assert.equal(savedPayload.password, 'hashed:Password1');
  assert.equal(savedPayload.email, 'abebe@aau.edu.et');
});

test('register returns 400 with field errors for invalid fields or disallowed role', async () => {
  let createCalled = false;
  const { register } = createAuthHandlers({
    UserModel: {
      async create() {
        createCalled = true;
      },
    },
  });

  const req = {
    body: {
      name: 'A',
      email: 'not-an-email',
      password: 'weak',
      role: 'admin',
    },
  };
  const res = createMockRes();

  await register(req, res, () => {});

  assert.equal(createCalled, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.ok(res.body.errors.name);
  assert.ok(res.body.errors.email);
  assert.ok(res.body.errors.password);
  assert.ok(res.body.errors.role);
});

test('register returns 409 when email is already registered', async () => {
  const { register } = createAuthHandlers({
    UserModel: {
      async findOne() {
        return { _id: 'existing-1' };
      },
    },
  });

  const req = {
    body: {
      name: 'Abebe Bikila',
      email: 'abebe@aau.edu.et',
      password: 'Password1',
      role: 'staff',
    },
  };
  const res = createMockRes();

  await register(req, res, () => {});

  assert.equal(res.statusCode, 409);
  assert.equal(res.body.success, false);
  assert.equal(res.body.errors.email, 'Email already in use');
});

test('register returns 409 on MongoDB duplicate key error (11000)', async () => {
  const { register } = createAuthHandlers({
    UserModel: {
      async findOne() {
        return null;
      },
      async create() {
        const err = new Error('Duplicate key');
        err.code = 11000;
        throw err;
      },
    },
    hashPassword: async () => 'hashed',
  });

  const req = {
    body: {
      name: 'Abebe Bikila',
      email: 'abebe@aau.edu.et',
      password: 'Password1',
    },
  };
  const res = createMockRes();

  await register(req, res, () => {});

  assert.equal(res.statusCode, 409);
  assert.equal(res.body.success, false);
});

// --- login tests ---

test('login returns 200 with token and formatted user for valid credentials', async () => {
  const userDoc = {
    _id: 'user-2',
    fullName: 'Sara Tadesse',
    email: 'sara@aau.edu.et',
    password: 'hashed-password',
    role: 'staff',
  };

  const { login } = createAuthHandlers({
    UserModel: {
      async findOne({ email }) {
        assert.equal(email, 'sara@aau.edu.et');
        return userDoc;
      },
    },
    comparePassword: async (plain, hash) => plain === 'Password1' && hash === 'hashed-password',
    signToken: (user) => `jwt-${user._id}`,
  });

  const req = { body: { email: '  SARA@AAU.EDU.ET ', password: 'Password1' } };
  const res = createMockRes();

  await login(req, res, () => {});

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.token, 'jwt-user-2');
  assert.deepEqual(res.body.user, {
    id: 'user-2',
    name: 'Sara Tadesse',
    email: 'sara@aau.edu.et',
    role: 'staff',
  });
});

test('login returns 400 when email or password is missing', async () => {
  const { login } = createAuthHandlers();
  const req = { body: { email: 'sara@aau.edu.et', password: '' } };
  const res = createMockRes();

  await login(req, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test('login returns generic 401 for unknown email or wrong password', async () => {
  const { login: loginUnknown } = createAuthHandlers({
    UserModel: { async findOne() { return null; } },
  });
  const res1 = createMockRes();
  await loginUnknown({ body: { email: 'none@aau.edu.et', password: 'Password1' } }, res1, () => {});
  assert.equal(res1.statusCode, 401);
  assert.equal(res1.body.message, 'Invalid email or password');

  const { login: loginWrongPw } = createAuthHandlers({
    UserModel: {
      async findOne() {
        return { _id: 'u1', password: 'hash' };
      },
    },
    comparePassword: async () => false,
  });
  const res2 = createMockRes();
  await loginWrongPw({ body: { email: 'sara@aau.edu.et', password: 'Wrong123' } }, res2, () => {});
  assert.equal(res2.statusCode, 401);
  assert.equal(res2.body.message, 'Invalid email or password');
});

// --- getCurrentUser tests ---

test('getCurrentUser returns formatted user from req.user', async () => {
  const { getCurrentUser } = createAuthHandlers();
  const req = {
    user: {
      _id: 'user-3',
      fullName: 'Abel H',
      email: 'abel@aau.edu.et',
      role: 'student',
    },
  };
  const res = createMockRes();

  await getCurrentUser(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.user, {
    id: 'user-3',
    name: 'Abel H',
    email: 'abel@aau.edu.et',
    role: 'student',
  });
});
