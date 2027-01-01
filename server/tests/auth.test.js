import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/services/authService.js';

const TEST_JWT_SECRET = 'test-only-jwt-secret-not-for-production-12345';
const TEST_PASSWORD = 'TestPassword123!';

function createFakeUserModel(users) {
  function wrapResult(doc) {
    return {
      select(fields) {
        if (!doc) return Promise.resolve(null);
        const clone = { ...doc };
        if (typeof fields === 'string' && fields.includes('-passwordHash')) {
          delete clone.passwordHash;
        }
        return Promise.resolve(clone);
      },
    };
  }

  return {
    findOne(query) {
      const found = users.find((u) => u.email === query.email) || null;
      return wrapResult(found);
    },
    findById(id) {
      const found = users.find((u) => u._id === id) || null;
      return wrapResult(found);
    },
  };
}

describe('Auth API', () => {
  let server;
  let baseUrl;
  let originalJwtSecret;
  let validToken;

  before(async () => {
    originalJwtSecret = env.jwtSecret;
    env.jwtSecret = TEST_JWT_SECRET;

    const passwordHash = await hashPassword(TEST_PASSWORD);
    const fakeUsers = [
      {
        _id: '507f1f77bcf86cd799439011',
        name: 'Aman',
        email: 'aman@demo.com',
        passwordHash,
        createdAt: new Date('2027-01-01T00:00:00.000Z'),
        updatedAt: new Date('2027-01-01T00:00:00.000Z'),
      },
    ];

    const app = createApp({ UserModel: createFakeUserModel(fakeUsers) });
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    env.jwtSecret = originalJwtSecret;
    if (server) {
      await new Promise((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('POST /api/auth/login succeeds with valid credentials and omits passwordHash', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'AMAN@DEMO.COM', password: TEST_PASSWORD }),
    });

    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(typeof body.data.token, 'string');
    assert.ok(body.data.token.length > 0);
    assert.equal(body.data.user.email, 'aman@demo.com');
    assert.equal(body.data.user.name, 'Aman');
    assert.equal('passwordHash' in body.data.user, false);

    validToken = body.data.token;
  });

  it('POST /api/auth/login returns 401 for invalid password', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'aman@demo.com', password: 'WrongPassword!' }),
    });

    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.error.message, 'Invalid email or password.');
  });

  it('POST /api/auth/login returns 400 for invalid email input', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: TEST_PASSWORD }),
    });

    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
  });

  it('GET /api/auth/me returns 401 without a token', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`);
    const body = await res.json();

    assert.equal(res.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.error.message, 'Authentication token is required.');
  });

  it('GET /api/auth/me returns 401 for an expired token', async () => {
    const expiredToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', email: 'aman@demo.com' },
      TEST_JWT_SECRET,
      { expiresIn: -10 }
    );

    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    const body = await res.json();

    assert.equal(res.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.error.message, 'Authentication token has expired.');
  });

  it('GET /api/auth/me returns 200 and user profile with a valid token', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${validToken}` },
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.user.email, 'aman@demo.com');
    assert.equal(body.data.user.name, 'Aman');
    assert.equal('passwordHash' in body.data.user, false);
  });
});

