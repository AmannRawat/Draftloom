import { useCallback, useEffect, useRef, useState } from 'react';
import { updateDocument } from '../services/documentsApi.js';

const DEFAULT_DEBOUNCE_MS = 800;

export function useDocumentAutosave({
  docId,
  canEdit = false,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  onSaved,
}) {
  const [status, setStatus] = useState('saved'); // saved | unsaved | saving | error
  const [error, setError] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [accessRevoked, setAccessRevoked] = useState(false);

  const mountedRef = useRef(true);
  const activeDocIdRef = useRef(docId);
  const canEditRef = useRef(canEdit);
  const accessRevokedRef = useRef(false);
  const timerRef = useRef(null);
  const inFlightRef = useRef(false);

  const lastSavedTitleRef = useRef('');
  const lastSavedContentJsonRef = useRef('');
  const pendingTitleRef = useRef(undefined);
  const pendingContentRef = useRef(undefined);
  const hasQueuedWorkRef = useRef(false);
  const hydratedRef = useRef(false);
  const onSavedRef = useRef(onSaved);

  useEffect(() => {
    onSavedRef.current = onSaved;
  }, [onSaved]);

  useEffect(() => {
    canEditRef.current = canEdit;
  }, [canEdit]);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    activeDocIdRef.current = docId;
    hydratedRef.current = false;
    pendingTitleRef.current = undefined;
    pendingContentRef.current = undefined;
    hasQueuedWorkRef.current = false;
    inFlightRef.current = false;
    accessRevokedRef.current = false;
    clearTimer();
    setStatus('saved');
    setError('');
    setAccessRevoked(false);

    return () => {
      mountedRef.current = false;
      clearTimer();
    };
  }, [docId, clearTimer]);

  const hasPendingChanges = useCallback(() => {
    return (
      pendingTitleRef.current !== undefined ||
      pendingContentRef.current !== undefined
    );
  }, []);

  const hydrate = useCallback(
    (doc) => {
      clearTimer();
      hydratedRef.current = true;
      lastSavedTitleRef.current = doc?.title ?? '';
      lastSavedContentJsonRef.current = JSON.stringify(doc?.content ?? null);
      pendingTitleRef.current = undefined;
      pendingContentRef.current = undefined;
      hasQueuedWorkRef.current = false;
      accessRevokedRef.current = false;
      setLastSavedAt(doc?.updatedAt || null);
      setStatus('saved');
      setError('');
      setAccessRevoked(false);
    },
    [clearTimer]
  );

  const runSave = useCallback(async () => {
    clearTimer();
    const targetDocId = activeDocIdRef.current;
    if (!targetDocId || !canEditRef.current || accessRevokedRef.current) {
      return false;
    }

    if (inFlightRef.current) {
      hasQueuedWorkRef.current = true;
      return true;
    }

    const payload = {};
    const sentTitle = pendingTitleRef.current;
    const sentContent = pendingContentRef.current;
    const sentContentJson =
      sentContent !== undefined ? JSON.stringify(sentContent) : undefined;

    if (sentTitle !== undefined) {
      const trimmed = sentTitle.trim();
      if (!trimmed) {
        setStatus('error');
        setError('Title cannot be empty.');
        return false;
      }
      payload.title = trimmed;
    }

    if (sentContent !== undefined) {
      payload.content = sentContent;
    }

    if (Object.keys(payload).length === 0) {
      if (mountedRef.current && activeDocIdRef.current === targetDocId) {
        setStatus('saved');
      }
      return true;
    }

    // Clear the snapshot we are about to send so new edits during flight remain queued
    pendingTitleRef.current = undefined;
    pendingContentRef.current = undefined;
    inFlightRef.current = true;

    if (mountedRef.current && activeDocIdRef.current === targetDocId) {
      setStatus('saving');
      setError('');
    }

    try {
      const updated = await updateDocument(targetDocId, payload);

      // Ignore stale response if user navigated to another document
      if (activeDocIdRef.current !== targetDocId) {
        return true;
      }

      if (payload.title !== undefined) {
        lastSavedTitleRef.current = updated.title;
      }
      if (sentContentJson !== undefined) {
        lastSavedContentJsonRef.current = sentContentJson;
      }

      if (mountedRef.current) {
        setLastSavedAt(updated.updatedAt);
        onSavedRef.current?.(updated);
      }

      inFlightRef.current = false;

      if (hasQueuedWorkRef.current || hasPendingChanges()) {
        hasQueuedWorkRef.current = false;
        return runSave();
      }

      if (mountedRef.current) {
        setStatus('saved');
        setError('');
      }
      return true;
    } catch (err) {
      inFlightRef.current = false;

      // Preserve failed snapshot unless newer edits superseded it
      if (
        sentTitle !== undefined &&
        pendingTitleRef.current === undefined &&
        activeDocIdRef.current === targetDocId
      ) {
        pendingTitleRef.current = sentTitle;
      }
      if (
        sentContent !== undefined &&
        pendingContentRef.current === undefined &&
        activeDocIdRef.current === targetDocId
      ) {
        pendingContentRef.current = sentContent;
      }

      if (mountedRef.current && activeDocIdRef.current === targetDocId) {
        if (err.statusCode === 401 || err.statusCode === 403) {
          accessRevokedRef.current = true;
          setAccessRevoked(true);
          setStatus('error');
          setError(
            'Your access to this document was revoked. Unsaved changes are kept in your editor only.'
          );
          clearTimer();
        } else {
          setStatus('error');
          setError(err.message || 'Failed to save changes.');
        }
      }
      return false;
    }
  }, [clearTimer, hasPendingChanges]);

  const scheduleSave = useCallback(() => {
    if (!canEditRef.current || !hydratedRef.current || accessRevokedRef.current) {
      return;
    }
    setStatus((prev) => (prev === 'saving' ? 'saving' : 'unsaved'));
    setError('');
    clearTimer();
    timerRef.current = setTimeout(() => {
      runSave();
    }, debounceMs);
  }, [clearTimer, debounceMs, runSave]);

  const scheduleTitleChange = useCallback(
    (nextTitle) => {
      if (!canEditRef.current || !hydratedRef.current) return;
      if (nextTitle.trim() === lastSavedTitleRef.current) {
        pendingTitleRef.current = undefined;
        if (!hasPendingChanges() && !inFlightRef.current) {
          clearTimer();
          setStatus('saved');
          setError('');
        }
        return;
      }
      pendingTitleRef.current = nextTitle;
      scheduleSave();
    },
    [clearTimer, hasPendingChanges, scheduleSave]
  );

  const scheduleContentChange = useCallback(
    (nextContent) => {
      if (!canEditRef.current || !hydratedRef.current) return;
      const serialized = JSON.stringify(nextContent);
      if (serialized === lastSavedContentJsonRef.current) {
        return;
      }
      pendingContentRef.current = nextContent;
      scheduleSave();
    },
    [scheduleSave]
  );

  // Warn before closing/reloading tab with unsaved changes
  useEffect(() => {
    function handleBeforeUnload(event) {
      if (inFlightRef.current || hasPendingChanges()) {
        event.preventDefault();
        event.returnValue = '';
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasPendingChanges]);

  return {
    status,
    error,
    lastSavedAt,
    accessRevoked,
    hasUnsavedChanges: status === 'unsaved' || status === 'saving' || status === 'error',
    hydrate,
    scheduleTitleChange,
    scheduleContentChange,
    saveNow: runSave,
  };
}

