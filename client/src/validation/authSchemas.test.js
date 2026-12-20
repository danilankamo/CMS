import assert from 'node:assert/strict';
import test from 'node:test';
import { getPasswordStrength, loginSchema, registerSchema } from './authSchemas.js';

// --- loginSchema tests ---

test('loginSchema accepts valid email and password and normalizes email', () => {
  const result = loginSchema.safeParse({
    email: '  Abebe@AAU.edu.et ',
    password: 'Password1',
  });

  assert.equal(result.success, true);
  assert.equal(result.data.email, 'abebe@aau.edu.et');
});

test('loginSchema rejects invalid email and empty password', () => {
  const result = loginSchema.safeParse({
    email: 'bad-email',
    password: '',
  });

  assert.equal(result.success, false);
  const paths = result.error.issues.map((issue) => issue.path[0]);
  assert.ok(paths.includes('email'));
  assert.ok(paths.includes('password'));
});

// --- registerSchema tests ---

test('registerSchema accepts valid student registration', () => {
  const result = registerSchema.safeParse({
    name: 'Abebe Bikila',
    email: 'abebe@aau.edu.et',
    role: 'student',
    universityId: 'UGR/1234/17',
    password: 'Password1',
    confirmPassword: 'Password1',
  });

  assert.equal(result.success, true);
});

test('registerSchema rejects disallowed roles and weak passwords', () => {
  const result = registerSchema.safeParse({
    name: 'A',
    email: 'invalid',
    role: 'admin',
    password: 'short',
    confirmPassword: 'short',
  });

  assert.equal(result.success, false);
  const paths = result.error.issues.map((issue) => issue.path[0]);
  assert.ok(paths.includes('name'));
  assert.ok(paths.includes('email'));
  assert.ok(paths.includes('role'));
  assert.ok(paths.includes('password'));
});

test('registerSchema rejects mismatched confirmPassword', () => {
  const result = registerSchema.safeParse({
    name: 'Abebe Bikila',
    email: 'abebe@aau.edu.et',
    role: 'student',
    password: 'Password1',
    confirmPassword: 'Different1',
  });

  assert.equal(result.success, false);
  const paths = result.error.issues.map((issue) => issue.path[0]);
  assert.ok(paths.includes('confirmPassword'));
});

// --- getPasswordStrength tests ---

test('getPasswordStrength scores empty, weak, and strong passwords', () => {
  assert.equal(getPasswordStrength('').score, 0);
  assert.equal(getPasswordStrength('Ab1').label, 'Weak');
  assert.equal(getPasswordStrength('StrongPass12!').label, 'Strong');
});
