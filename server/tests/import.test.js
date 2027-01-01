import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { signToken } from '../src/services/authService.js';

const TEST_JWT_SECRET = 'test-only-import-jwt-secret-not-for-prod-99887';

const AMAN = {
  _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011').toString(),
  name: 'Aman',
  email: 'aman@demo.com',
  createdAt: new Date('2027-01-01T00:00:00.000Z'),
  updatedAt: new Date('2027-01-01T00:00:00.000Z'),
};

function createFakeUserModel(users) {
  return {
    findById(id) {
      const found = users.find((u) => u._id === id) || null;
      return {
        select() {
          return Promise.resolve(found ? { ...found } : null);
        },
      };
    },
  };
}

function createFakeDocumentModel(store) {
  return {
    async create(data) {
      const now = new Date();
      const raw = {
        _id: new mongoose.Types.ObjectId().toString(),
        title: data.title,
        content: data.content,
        owner: data.owner.toString(),
        sharedWith: [],
        createdAt: now,
        updatedAt: now,
      };
      store.push(raw);
      return raw;
    },
  };
}

function makeFormData(filename, content, mimeType) {
  const form = new FormData();
  const blob = new Blob([content], { type: mimeType });
  form.append('file', blob, filename);
  return form;
}

describe('Document Import API', () => {
  let server;
  let baseUrl;
  let originalJwtSecret;
  let amanToken;

  before(async () => {
    originalJwtSecret = env.jwtSecret;
    env.jwtSecret = TEST_JWT_SECRET;

    const app = createApp({
      UserModel: createFakeUserModel([AMAN]),
      DocumentModel: createFakeDocumentModel([]),
    });

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    amanToken = signToken(AMAN);
  });

  after(async () => {
    env.jwtSecret = originalJwtSecret;
    if (server) {
      await new Promise((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('rejects unauthenticated import requests', async () => {
    const res = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      body: makeFormData('notes.txt', 'Hello world', 'text/plain'),
    });
    assert.equal(res.status, 401);
  });

  it('imports a .txt file preserving paragraphs, line breaks, safe title, and ownership', async () => {
    const txt = 'Line one\nLine two\n\nSecond paragraph';
    const res = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${amanToken}` },
      body: makeFormData('meeting_notes-v1.txt', txt, 'text/plain'),
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.data.document.title, 'meeting notes v1');
    assert.equal(body.data.document.owner.id, AMAN._id);
    assert.equal(body.data.document.content.type, 'doc');
    assert.equal(body.data.document.content.content.length, 2);
    assert.deepEqual(body.data.document.content.content[0].content, [
      { type: 'text', text: 'Line one' },
      { type: 'hardBreak' },
      { type: 'text', text: 'Line two' },
    ]);
  });

  it('imports a .md file converting headings, bold, italic, lists, and treating HTML as text', async () => {
    const md = [
      '# Sprint Plan',
      '',
      'Ship **fast** and stay *focused*.',
      '',
      '- **First** task',
      '- Second task',
      '',
      '1. Step one',
      '2. Step two',
      '',
      '<script>alert(1)</script>',
    ].join('\n');

    const res = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${amanToken}` },
      body: makeFormData('sprint.md', md, 'text/markdown'),
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.data.document.title, 'sprint');
    const blocks = body.data.document.content.content;
    assert.equal(blocks[0].type, 'heading');
    assert.equal(blocks[0].attrs.level, 1);
    assert.equal(blocks[1].type, 'paragraph');
    assert.equal(blocks[2].type, 'bulletList');
    assert.equal(blocks[3].type, 'orderedList');
    assert.equal(blocks[4].type, 'paragraph');
    assert.equal(blocks[4].content[0].type, 'text');
    assert.equal(blocks[4].content[0].text, '<script>alert(1)</script>');
  });

  it('rejects unsupported file extensions', async () => {
    const res = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${amanToken}` },
      body: makeFormData('report.pdf', 'not really pdf', 'application/pdf'),
    });
    assert.equal(res.status, 400);
  });

  it('rejects oversized files exceeding 100 KB', async () => {
    const oversized = 'a'.repeat(101 * 1024);
    const res = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${amanToken}` },
      body: makeFormData('huge.txt', oversized, 'text/plain'),
    });
    assert.equal(res.status, 400);
  });

  it('rejects empty files', async () => {
    const res = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${amanToken}` },
      body: makeFormData('empty.txt', '   \n\n  ', 'text/plain'),
    });
    assert.equal(res.status, 400);
  });
});

