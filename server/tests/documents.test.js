import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { signToken } from '../src/services/authService.js';

const TEST_JWT_SECRET = 'test-only-docs-jwt-secret-not-for-prod-67890';

const AMAN = {
  _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011').toString(),
  name: 'Aman',
  email: 'aman@demo.com',
  createdAt: new Date('2027-01-01T00:00:00.000Z'),
  updatedAt: new Date('2027-01-01T00:00:00.000Z'),
};

const MINO = {
  _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439022').toString(),
  name: 'Mino',
  email: 'mino@demo.com',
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

function createFakeDocumentModel(store, users) {
  function attachMethods(raw) {
    const doc = {
      ...raw,
      async populate(field) {
        if (field === 'owner') {
          const found = users.find((u) => u._id === raw.owner?.toString());
          if (found) {
            this.owner = { _id: found._id, name: found.name, email: found.email };
          }
        }
        return this;
      },
      markModified() {},
      async save() {
        raw.title = this.title;
        raw.content = this.content;
        raw.updatedAt = new Date();
        this.updatedAt = raw.updatedAt;
        return this;
      },
      async deleteOne() {
        const idx = store.findIndex((item) => item._id === raw._id);
        if (idx !== -1) store.splice(idx, 1);
      },
    };
    return doc;
  }

  function makeListQuery(filtered) {
    let omitContent = false;
    const query = {
      select(fields) {
        if (fields === '-content') omitContent = true;
        return query;
      },
      populate() {
        return query;
      },
      sort() {
        return Promise.resolve(
          [...filtered]
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((raw) => {
              const doc = attachMethods(raw);
              const ownerObj = users.find((u) => u._id === raw.owner?.toString());
              if (ownerObj) {
                doc.owner = {
                  _id: ownerObj._id,
                  name: ownerObj.name,
                  email: ownerObj.email,
                };
              }
              if (omitContent) delete doc.content;
              return doc;
            })
        );
      },
    };
    return query;
  }

  return {
    async create(data) {
      const now = new Date();
      const raw = {
        _id: new mongoose.Types.ObjectId().toString(),
        title: data.title,
        content: data.content,
        owner: data.owner.toString(),
        sharedWith: (data.sharedWith || []).map((id) => id.toString()),
        createdAt: now,
        updatedAt: now,
      };
      store.push(raw);
      return attachMethods(raw);
    },
    find(filter) {
      const clauses = filter.$or || [];
      const filtered = store.filter((raw) =>
        clauses.some((clause) => {
          if (clause.owner && raw.owner === clause.owner.toString()) return true;
          if (
            clause.sharedWith &&
            raw.sharedWith.includes(clause.sharedWith.toString())
          ) {
            return true;
          }
          return false;
        })
      );
      return makeListQuery(filtered);
    },
    findById(id) {
      const raw = store.find((item) => item._id === id?.toString()) || null;
      const result = raw ? attachMethods(raw) : null;
      const thenable = Promise.resolve(result);
      thenable.populate = async (field) => {
        if (!result) return null;
        return result.populate(field);
      };
      return thenable;
    },
  };
}

describe('Documents API', () => {
  let server;
  let baseUrl;
  let originalJwtSecret;
  let amanToken;
  let minoToken;
  let store;
  let createdDocId;
  let sharedDocId;

  before(async () => {
    originalJwtSecret = env.jwtSecret;
    env.jwtSecret = TEST_JWT_SECRET;

    store = [];
    const users = [AMAN, MINO];
    const app = createApp({
      UserModel: createFakeUserModel(users),
      DocumentModel: createFakeDocumentModel(store, users),
    });

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    amanToken = signToken(AMAN);
    minoToken = signToken(MINO);

    // Seed one shared doc owned by Aman, shared with Mino
    const now = new Date();
    sharedDocId = new mongoose.Types.ObjectId().toString();
    store.push({
      _id: sharedDocId,
      title: 'Shared Spec',
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      owner: AMAN._id,
      sharedWith: [MINO._id],
      createdAt: now,
      updatedAt: now,
    });
  });

  after(async () => {
    env.jwtSecret = originalJwtSecret;
    if (server) {
      await new Promise((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('creates a document and assigns ownership from the authenticated user', async () => {
    const res = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ title: '  Aman Private Notes  ' }),
    });

    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.document.title, 'Aman Private Notes');
    assert.equal(body.data.document.owner.id, AMAN._id);
    assert.equal(body.data.document.isOwner, true);
    assert.equal(body.data.document.content.type, 'doc');
    assert.deepEqual(body.data.document.sharedWith, []);

    createdDocId = body.data.document.id;
  });

  it('isolates document listings between users and omits content', async () => {
    const amanRes = await fetch(`${baseUrl}/api/documents`, {
      headers: { Authorization: `Bearer ${amanToken}` },
    });
    const amanBody = await amanRes.json();

    assert.equal(amanRes.status, 200);
    assert.equal(amanBody.data.owned.length, 2);
    assert.equal(amanBody.data.shared.length, 0);
    assert.equal('content' in amanBody.data.owned[0], false);

    const minoRes = await fetch(`${baseUrl}/api/documents`, {
      headers: { Authorization: `Bearer ${minoToken}` },
    });
    const minoBody = await minoRes.json();

    assert.equal(minoRes.status, 200);
    assert.equal(minoBody.data.owned.length, 0);
    assert.equal(minoBody.data.shared.length, 1);
    assert.equal(minoBody.data.shared[0].id, sharedDocId);
    assert.equal('content' in minoBody.data.shared[0], false);
  });

  it('denies access when another user tries to read or edit a private document', async () => {
    const getRes = await fetch(`${baseUrl}/api/documents/${createdDocId}`, {
      headers: { Authorization: `Bearer ${minoToken}` },
    });
    assert.equal(getRes.status, 403);

    const patchRes = await fetch(`${baseUrl}/api/documents/${createdDocId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${minoToken}`,
      },
      body: JSON.stringify({ title: 'Unauthorized Edit' }),
    });
    assert.equal(patchRes.status, 403);
  });

  it('allows owner and authorized shared users to update, while ignoring owner/sharedWith fields', async () => {
    const sharedUpdateRes = await fetch(
      `${baseUrl}/api/documents/${sharedDocId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${minoToken}`,
        },
        body: JSON.stringify({
          title: 'Shared Spec v2',
          owner: MINO._id,
          sharedWith: [],
        }),
      }
    );
    const sharedBody = await sharedUpdateRes.json();

    assert.equal(sharedUpdateRes.status, 200);
    assert.equal(sharedBody.data.document.title, 'Shared Spec v2');
    assert.equal(sharedBody.data.document.owner.id, AMAN._id);
    assert.deepEqual(sharedBody.data.document.sharedWith, [MINO._id]);

    const ownerOnlyFieldsRes = await fetch(
      `${baseUrl}/api/documents/${createdDocId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${amanToken}`,
        },
        body: JSON.stringify({ owner: MINO._id, sharedWith: [MINO._id] }),
      }
    );
    assert.equal(ownerOnlyFieldsRes.status, 400);
  });

  it('prevents unauthorized deletion and allows owner deletion', async () => {
    const sharedDeleteRes = await fetch(
      `${baseUrl}/api/documents/${sharedDocId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${minoToken}` },
      }
    );
    assert.equal(sharedDeleteRes.status, 403);

    const ownerDeleteRes = await fetch(
      `${baseUrl}/api/documents/${createdDocId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${amanToken}` },
      }
    );
    const ownerDeleteBody = await ownerDeleteRes.json();
    assert.equal(ownerDeleteRes.status, 200);
    assert.equal(ownerDeleteBody.data.id, createdDocId);
  });

  it('rejects invalid IDs, empty/oversized titles, and invalid Tiptap JSON', async () => {
    const badIdRes = await fetch(`${baseUrl}/api/documents/not-a-valid-id`, {
      headers: { Authorization: `Bearer ${amanToken}` },
    });
    assert.equal(badIdRes.status, 400);

    const emptyTitleRes = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ title: '   ' }),
    });
    assert.equal(emptyTitleRes.status, 400);

    const longTitleRes = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ title: 'a'.repeat(151) }),
    });
    assert.equal(longTitleRes.status, 400);

    const badContentRes = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ title: 'Bad JSON', content: { type: 'paragraph' } }),
    });
    assert.equal(badContentRes.status, 400);
  });

  it('saves formatted Tiptap content and preserves formatting when reopened', async () => {
    const formattedContent = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Project Plan' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Bold', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' and ' },
            { type: 'text', text: 'italic', marks: [{ type: 'italic' }] },
            { type: 'text', text: ' and ' },
            { type: 'text', text: 'underline', marks: [{ type: 'underline' }] },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Item one' }],
                },
              ],
            },
          ],
        },
      ],
    };

    const createRes = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ title: 'Formatted Doc', content: formattedContent }),
    });
    const createdBody = await createRes.json();
    assert.equal(createRes.status, 201);

    const reopenRes = await fetch(
      `${baseUrl}/api/documents/${createdBody.data.document.id}`,
      { headers: { Authorization: `Bearer ${amanToken}` } }
    );
    const reopenBody = await reopenRes.json();
    assert.equal(reopenRes.status, 200);
    assert.deepEqual(reopenBody.data.document.content, formattedContent);
  });

  it('rejects unsupported node types, invalid heading levels, and oversized content', async () => {
    const unsupportedNode = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({
        title: 'Unsupported Node',
        content: { type: 'doc', content: [{ type: 'script' }] },
      }),
    });
    assert.equal(unsupportedNode.status, 400);

    const badHeadingLevel = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({
        title: 'Bad Heading',
        content: {
          type: 'doc',
          content: [{ type: 'heading', attrs: { level: 5 }, content: [] }],
        },
      }),
    });
    assert.equal(badHeadingLevel.status, 400);

    const oversized = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({
        title: 'Oversized Doc',
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'x'.repeat(530 * 1024) }],
            },
          ],
        },
      }),
    });
    assert.equal(oversized.status, 400);
  });

  it('accepts allowlisted text color, highlight, strike, and alignment, and rejects unsafe values', async () => {
    const validStyled = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({
        title: 'Styled Doc',
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              attrs: { textAlign: 'center' },
              content: [
                {
                  type: 'text',
                  text: 'Forest',
                  marks: [
                    { type: 'textStyle', attrs: { color: '#204D3B' } },
                    { type: 'highlight', attrs: { color: '#FEF08A' } },
                    { type: 'strike' },
                  ],
                },
              ],
            },
          ],
        },
      }),
    });
    assert.equal(validStyled.status, 201);

    const badColor = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({
        title: 'Bad Color',
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Unsafe',
                  marks: [{ type: 'textStyle', attrs: { color: 'url(javascript:alert(1))' } }],
                },
              ],
            },
          ],
        },
      }),
    });
    assert.equal(badColor.status, 400);

    const badAlign = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({
        title: 'Bad Align',
        content: {
          type: 'doc',
          content: [{ type: 'paragraph', attrs: { textAlign: 'justify' }, content: [] }],
        },
      }),
    });
    assert.equal(badAlign.status, 400);
  });
});

