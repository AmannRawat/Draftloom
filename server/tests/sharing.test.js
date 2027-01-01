import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { signToken } from '../src/services/authService.js';

const TEST_JWT_SECRET = 'test-only-sharing-jwt-secret-not-for-prod-11223';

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
    findOne(query) {
      const found = users.find((u) => u.email === query.email) || null;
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
      owner: raw.owner,
      sharedWith: [...raw.sharedWith],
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

  function resolvePopulate(doc, field) {
    if (field === 'owner') {
      const found = users.find((u) => u._id === doc.owner?.toString());
      if (found) {
        doc.owner = { _id: found._id, name: found.name, email: found.email };
      }
    } else if (field === 'sharedWith') {
      doc.sharedWith = doc.sharedWith
        .map((id) => users.find((u) => u._id === id?.toString()))
        .filter(Boolean)
        .map((u) => ({ _id: u._id, name: u.name, email: u.email }));
    }
    return doc;
  }

  function makeChainableFindById(raw) {
    const doc = raw ? attachMethods(raw) : null;
    const fields = [];
    const chain = {
      populate(field) {
        fields.push(field);
        return chain;
      },
      then(resolve, reject) {
        if (!doc) return Promise.resolve(null).then(resolve, reject);
        for (const field of fields) resolvePopulate(doc, field);
        return Promise.resolve(doc).then(resolve, reject);
      },
    };
    return chain;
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
              resolvePopulate(doc, 'owner');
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
      return makeChainableFindById(raw);
    },
    async updateOne(filter, update) {
      const raw = store.find(
        (item) =>
          item._id === filter._id?.toString() &&
          item.owner === filter.owner?.toString()
      );
      if (!raw) return { matchedCount: 0, modifiedCount: 0 };

      let modifiedCount = 0;
      if (update.$addToSet?.sharedWith) {
        const target = update.$addToSet.sharedWith.toString();
        if (!raw.sharedWith.includes(target)) {
          raw.sharedWith.push(target);
          modifiedCount = 1;
        }
      }
      if (update.$pull?.sharedWith) {
        const target = update.$pull.sharedWith.toString();
        const before = raw.sharedWith.length;
        raw.sharedWith = raw.sharedWith.filter((id) => id !== target);
        if (raw.sharedWith.length !== before) modifiedCount = 1;
      }
      return { matchedCount: 1, modifiedCount };
    },
  };
}

describe('Document Sharing API', () => {
  let server;
  let baseUrl;
  let originalJwtSecret;
  let amanToken;
  let minoToken;
  let docId;

  before(async () => {
    originalJwtSecret = env.jwtSecret;
    env.jwtSecret = TEST_JWT_SECRET;

    const store = [];
    const users = [AMAN, MINO];
    const app = createApp({
      UserModel: createFakeUserModel(users),
      DocumentModel: createFakeDocumentModel(store, users),
    });

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    amanToken = signToken(AMAN);
    minoToken = signToken(MINO);

    const createRes = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ title: 'Team Roadmap' }),
    });
    const created = await createRes.json();
    docId = created.data.document.id;
  });

  after(async () => {
    env.jwtSecret = originalJwtSecret;
    if (server) {
      await new Promise((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('owner successfully shares a document with a registered user', async () => {
    const res = await fetch(`${baseUrl}/api/documents/${docId}/share`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ email: 'MINO@DEMO.COM' }),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.sharedWith.length, 1);
    assert.equal(body.data.sharedWith[0].email, 'mino@demo.com');
    assert.equal('passwordHash' in body.data.sharedWith[0], false);
  });

  it('prevents duplicate sharing and rejects self-share or nonexistent user', async () => {
    const dupRes = await fetch(`${baseUrl}/api/documents/${docId}/share`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ email: 'mino@demo.com' }),
    });
    assert.equal(dupRes.status, 409);

    const selfRes = await fetch(`${baseUrl}/api/documents/${docId}/share`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ email: 'aman@demo.com' }),
    });
    assert.equal(selfRes.status, 400);

    const missingRes = await fetch(`${baseUrl}/api/documents/${docId}/share`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${amanToken}`,
      },
      body: JSON.stringify({ email: 'nobody@demo.com' }),
    });
    assert.equal(missingRes.status, 404);
  });

  it('shared user can list, open, and edit the document', async () => {
    const listRes = await fetch(`${baseUrl}/api/documents`, {
      headers: { Authorization: `Bearer ${minoToken}` },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.data.shared.length, 1);
    assert.equal(listBody.data.shared[0].id, docId);

    const getRes = await fetch(`${baseUrl}/api/documents/${docId}`, {
      headers: { Authorization: `Bearer ${minoToken}` },
    });
    assert.equal(getRes.status, 200);

    const editRes = await fetch(`${baseUrl}/api/documents/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${minoToken}`,
      },
      body: JSON.stringify({ title: 'Team Roadmap (Edited by Mino)' }),
    });
    const editBody = await editRes.json();
    assert.equal(editRes.status, 200);
    assert.equal(editBody.data.document.title, 'Team Roadmap (Edited by Mino)');
  });

  it('non-owner cannot view shares, grant access, or revoke access', async () => {
    const sharesRes = await fetch(`${baseUrl}/api/documents/${docId}/shares`, {
      headers: { Authorization: `Bearer ${minoToken}` },
    });
    assert.equal(sharesRes.status, 403);

    const grantRes = await fetch(`${baseUrl}/api/documents/${docId}/share`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${minoToken}`,
      },
      body: JSON.stringify({ email: 'aman@demo.com' }),
    });
    assert.equal(grantRes.status, 403);

    const revokeRes = await fetch(
      `${baseUrl}/api/documents/${docId}/share/${MINO._id}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${minoToken}` },
      }
    );
    assert.equal(revokeRes.status, 403);
  });

  it('owner revokes access and revoked user can no longer read or edit', async () => {
    const revokeRes = await fetch(
      `${baseUrl}/api/documents/${docId}/share/${MINO._id}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${amanToken}` },
      }
    );
    const revokeBody = await revokeRes.json();
    assert.equal(revokeRes.status, 200);
    assert.equal(revokeBody.data.sharedWith.length, 0);

    const getRes = await fetch(`${baseUrl}/api/documents/${docId}`, {
      headers: { Authorization: `Bearer ${minoToken}` },
    });
    assert.equal(getRes.status, 403);

    const editRes = await fetch(`${baseUrl}/api/documents/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${minoToken}`,
      },
      body: JSON.stringify({ title: 'Should Fail' }),
    });
    assert.equal(editRes.status, 403);
  });
});

