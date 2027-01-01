import { useCallback, useEffect, useState } from 'react';
import {
  createDocument,
  deleteDocument,
  listDocuments,
  updateDocument,
} from '../services/documentsApi.js';

export function useDocuments() {
  const [owned, setOwned] = useState([]);
  const [shared, setShared] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listDocuments();
      setOwned(Array.isArray(data?.owned) ? data.owned : []);
      setShared(Array.isArray(data?.shared) ? data.shared : []);
    } catch (err) {
      setError(err.message || 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = useCallback(async (title) => {
    const doc = await createDocument(title ? { title } : {});
    setOwned((prev) => [doc, ...prev]);
    return doc;
  }, []);

  const rename = useCallback(async (id, title) => {
    const updated = await updateDocument(id, { title });
    setOwned((prev) => prev.map((doc) => (doc.id === id ? { ...doc, ...updated } : doc)));
    setShared((prev) => prev.map((doc) => (doc.id === id ? { ...doc, ...updated } : doc)));
    return updated;
  }, []);

  const remove = useCallback(async (id) => {
    await deleteDocument(id);
    setOwned((prev) => prev.filter((doc) => doc.id !== id));
    setShared((prev) => prev.filter((doc) => doc.id !== id));
  }, []);

  return { owned, shared, loading, error, refresh, create, rename, remove };
}

