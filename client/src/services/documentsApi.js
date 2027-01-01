import { apiRequest } from './api.js';

export async function listDocuments() {
  const result = await apiRequest('/api/documents');
  return result.data;
}

export async function createDocument(payload = {}) {
  const result = await apiRequest('/api/documents', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return result.data.document;
}

export async function getDocument(id) {
  const result = await apiRequest(`/api/documents/${encodeURIComponent(id)}`);
  return result.data.document;
}

export async function updateDocument(id, updates) {
  const result = await apiRequest(`/api/documents/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return result.data.document;
}

export async function deleteDocument(id) {
  const result = await apiRequest(`/api/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return result.data;
}

export async function listDocumentShares(id) {
  const result = await apiRequest(
    `/api/documents/${encodeURIComponent(id)}/shares`
  );
  return result.data;
}

export async function shareDocument(id, email) {
  const result = await apiRequest(
    `/api/documents/${encodeURIComponent(id)}/share`,
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    }
  );
  return result.data;
}

export async function revokeDocumentShare(id, userId) {
  const result = await apiRequest(
    `/api/documents/${encodeURIComponent(id)}/share/${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
    }
  );
  return result.data;
}

export async function importDocument(file) {
  const formData = new FormData();
  formData.append('file', file);
  const result = await apiRequest('/api/documents/import', {
    method: 'POST',
    body: formData,
  });
  return result.data.document;
}

