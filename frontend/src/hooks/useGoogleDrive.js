import { useState, useEffect, useCallback, useRef } from 'react';
import { API_BASE } from '../services/api';

// drive scope needed to modify file permissions (share as "anyone with link can view")
const SCOPES = 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive';
const GDRIVE_TOKEN_KEY = 'mevidireview_gdrive_token';

export default function useGoogleDrive() {
  const [googleConfig, setGoogleConfig] = useState(null);
  const getStoredToken = () => {
    try {
      return sessionStorage.getItem(GDRIVE_TOKEN_KEY);
    } catch {
      return null;
    }
  };
  const [isSignedIn, setIsSignedIn] = useState(() => !!getStoredToken());
  const [loading, setLoading] = useState(true);
  const [pickerReady, setPickerReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const tokenClientRef = useRef(null);
  const accessTokenRef = useRef(getStoredToken());

  useEffect(() => {
    let cancelled = false;
    async function loadConfig() {
      try {
        const res = await fetch(`${API_BASE}/config/google`);
        if (!res.ok) throw new Error('Config fetch failed');
        const data = await res.json();
        if (!cancelled) setGoogleConfig(data);
      } catch {
        // Config not available
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadConfig();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!googleConfig?.client_id || !googleConfig?.api_key) return;

    function initGapiPicker() {
      if (window.gapi) {
        window.gapi.load('picker', () => setPickerReady(true));
      }
    }

    if (window.gapi) {
      initGapiPicker();
    } else {
      const interval = setInterval(() => {
        if (window.gapi) {
          clearInterval(interval);
          initGapiPicker();
        }
      }, 200);
      return () => clearInterval(interval);
    }
  }, [googleConfig]);

  useEffect(() => {
    if (!googleConfig?.client_id) return;
    if (!window.google?.accounts?.oauth2) {
      const interval = setInterval(() => {
        if (window.google?.accounts?.oauth2) {
          clearInterval(interval);
          initTokenClient();
        }
      }, 200);
      return () => clearInterval(interval);
    } else {
      initTokenClient();
    }

    function initTokenClient() {
      tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: googleConfig.client_id,
        scope: SCOPES,
        callback: (tokenResponse) => {
          if (tokenResponse?.access_token) {
            accessTokenRef.current = tokenResponse.access_token;
            try {
              sessionStorage.setItem(GDRIVE_TOKEN_KEY, tokenResponse.access_token);
            } catch {
              /* ignore */
            }
            setIsSignedIn(true);
            const pending = pendingTokenPromiseRef.current;
            if (pending) {
              pendingTokenPromiseRef.current = null;
              pending.resolve(tokenResponse.access_token);
            }
          } else {
            const pending = pendingTokenPromiseRef.current;
            if (pending) {
              pendingTokenPromiseRef.current = null;
              pending.reject(new Error('Please grant access to share the file'));
            }
          }
        },
        error_callback: (err) => {
          const pending = pendingTokenPromiseRef.current;
          pendingTokenPromiseRef.current = null;
          const type = err?.type || '';
          const host = window.location.hostname || 'this site';
          const message = type === 'popup_failed_to_open'
            ? `Google sign-in popup was blocked. Allow popups for ${host} and try again.`
            : type === 'popup_closed'
              ? 'Google sign-in was closed before access was granted.'
              : `Google sign-in could not be opened. Allow popups for ${host} and try again.`;
          setAuthError(message);
          if (pending) {
            pending.reject(new Error(message));
          }
        },
      });
    }
  }, [googleConfig]);

  const pendingTokenPromiseRef = useRef(null);

  const signIn = useCallback(() => {
    if (tokenClientRef.current) {
      setAuthError('');
      tokenClientRef.current.requestAccessToken({ prompt: 'consent' });
    } else {
      setAuthError('Google Drive is still loading. Please try again in a moment.');
    }
  }, []);

  const signOut = useCallback(() => {
    accessTokenRef.current = null;
    try {
      sessionStorage.removeItem(GDRIVE_TOKEN_KEY);
    } catch {
      /* ignore */
    }
    setIsSignedIn(false);
    setAuthError('');
    pendingTokenPromiseRef.current = null;
  }, []);

  /** Request fresh token with consent - required before sharing files. Resolves when user grants access. */
  const ensureTokenWithConsent = useCallback(() => {
    return new Promise((resolve, reject) => {
      if (!tokenClientRef.current) {
        const message = 'Google Drive not ready';
        setAuthError(message);
        reject(new Error(message));
        return;
      }
      setAuthError('');
      pendingTokenPromiseRef.current = { resolve, reject };
      tokenClientRef.current.requestAccessToken({ prompt: 'consent' });
    });
  }, []);

  const openPicker = useCallback(() => {
    return new Promise((resolve, reject) => {
      if (!pickerReady || !googleConfig?.api_key) {
        reject(new Error('Google Drive not ready. Please refresh the page.'));
        return;
      }
      if (!accessTokenRef.current) {
        reject(new Error('Please sign in to Google first using the button above.'));
        return;
      }

      const view = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS);
      view.setMimeTypes('video/mp4,video/quicktime,video/webm');
      view.setMode(window.google.picker.DocsViewMode.LIST);

      const picker = new window.google.picker.PickerBuilder()
        .addView(view)
        .setOAuthToken(accessTokenRef.current)
        .setDeveloperKey(googleConfig.api_key)
        .setCallback((data) => {
          if (data.action === window.google.picker.Action.PICKED) {
            const doc = data.docs[0];
            resolve({
              fileId: doc.id,
              filename: doc.name,
              mimeType: doc.mimeType,
              fileSize: doc.sizeBytes ? parseInt(doc.sizeBytes, 10) : 0,
            });
          } else if (data.action === window.google.picker.Action.CANCEL) {
            resolve(null);
          } else if (data[window.google.picker.Response?.ERROR]) {
            const err = data[window.google.picker.Response.ERROR];
            reject(new Error(err === 'user_canceled' ? 'Picker closed' : `Google Drive error: ${err}`));
          }
        })
        .setTitle('Select a video from Google Drive')
        .build();

      picker.setVisible(true);
    });
  }, [pickerReady, googleConfig]);

  const makeFilePublic = useCallback(async (fileId) => {
    const token = accessTokenRef.current;
    if (!token) throw new Error('Not signed in to Google');
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}/permissions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `Could not share file: ${res.status}`);
    }
    return true;
  }, []);

  const available = !loading && !!googleConfig?.client_id && !!googleConfig?.api_key;

  const getAccessToken = useCallback(() => accessTokenRef.current ?? null, []);

  return {
    available,
    isSignedIn,
    loading,
    signIn,
    signOut,
    authError,
    openPicker,
    makeFilePublic,
    ensureTokenWithConsent,
    getAccessToken,
  };
}
