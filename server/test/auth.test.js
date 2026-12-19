import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

const apiBaseUrl = (
    process.env.CMS_API_URL || 'http://127.0.0.1:5000/api'
).replace(/\/+$/, '');

const credentials = {
    fullName: 'Hamid Auth Test',
    universityId: `TEST-${randomUUID()}`,
    email: `hamid-${randomUUID()}@aau.edu.et`,
    password: 'Password123',
    userType: 'student'
};

async function post(endpoint, payload) {
    const response = await fetch(`${apiBaseUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    return { response, body: await response.json() };
}

test('authentication API', async (t) => {
    await t.test('rejects registration with missing fields', async () => {
        const { response, body } = await post('/auth/register', {});

        assert.equal(response.status, 400);
        assert.equal(body.success, false);
        assert.equal(body.message, 'Validation failed');
    });

    await t.test('registers a user without returning the password', async () => {
        const { response, body } = await post('/auth/register', credentials);

        assert.equal(response.status, 201);
        assert.equal(body.success, true);
        assert.equal(body.user.fullName, credentials.fullName);
        assert.equal(body.user.email, credentials.email);
        assert.equal(body.user.role, 'requester');
        assert.ok(body.user.id);
        assert.equal('password' in body.user, false);
    });

    await t.test('rejects a duplicate email', async () => {
        const { response, body } = await post('/auth/register', credentials);

        assert.equal(response.status, 409);
        assert.equal(body.success, false);
        assert.equal(body.message, 'Email already registered');
    });

    await t.test('logs in with valid credentials', async () => {
        const { response, body } = await post('/auth/login', {
            email: credentials.email,
            password: credentials.password
        });

        assert.equal(response.status, 200);
        assert.equal(body.success, true);
        assert.ok(body.token);
        assert.equal(body.user.email, credentials.email);
        assert.equal(body.user.role, 'requester');
        assert.equal('password' in body.user, false);
    });

    await t.test('rejects invalid credentials with a generic message', async () => {
        const { response, body } = await post('/auth/login', {
            email: credentials.email,
            password: 'WrongPassword123'
        });

        assert.equal(response.status, 401);
        assert.equal(body.success, false);
        assert.equal(body.message, 'Invalid email or password');
    });
});
