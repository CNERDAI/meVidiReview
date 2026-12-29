export const API_BASE = '/projects/mevidireview/api';

let _token = null;

export function getToken() {
  return _token;
}

export function setToken(token) {
  _token = token;
}

export function clearToken() {
  _token = null;
}

async function apiFetch(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const headers = { ...options.headers };
  if (_token) {
    headers.Authorization = `Bearer ${_token}`;
  }
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const config = { ...options, headers };

  let res = await fetch(url, config);

  if (res.status === 401) {
    try {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (refreshRes.ok) {
        const refreshData = await refreshRes.json();
        const refreshPayload = refreshData?.data ?? refreshData;
        if (refreshPayload.access_token) {
          setToken(refreshPayload.access_token);
          const newHeaders = { ...headers, Authorization: `Bearer ${refreshPayload.access_token}` };
          res = await fetch(url, { ...config, headers: newHeaders });
        }
      }
    } catch {
      throw new Error('Session expired');
    }
  }

  if (!res.ok) {
    const text = await res.text();
    let err;
    try {
      err = JSON.parse(text);
    } catch {
      err = { message: text || res.statusText };
    }
    throw new Error(err.error || err.message || `Request failed: ${res.status}`);
  }

  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export const auth = {
  login: (email, password) =>
    apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name, email, password) =>
    apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  verifyEmail: (email, code) =>
    apiFetch('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  resendVerificationCode: (email) =>
    apiFetch('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  refresh: () =>
    fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    }).then(async (r) => {
      if (!r.ok) throw new Error('Refresh failed');
      const res = await r.json();
      const payload = res?.data ?? res;
      if (payload.access_token) setToken(payload.access_token);
      return payload;
    }),
  logout: () => apiFetch('/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword, newPassword) =>
    apiFetch('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    }),
  me: () => apiFetch('/auth/me'),
  updateProfile: (data) =>
    apiFetch('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

export const productions = {
  list: (params) => {
    const q = params ? new URLSearchParams(params).toString() : '';
    return apiFetch(`/productions${q ? `?${q}` : ''}`);
  },
  get: (id) => apiFetch(`/productions/${id}`),
  create: (data) =>
    apiFetch('/productions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id, data) =>
    apiFetch(`/productions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (id) => apiFetch(`/productions/${id}`, { method: 'DELETE' }),
  getTeam: (id) => apiFetch(`/productions/${id}/team`),
  addTeamMember: (id, data) =>
    apiFetch(`/productions/${id}/team`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  removeTeamMember: (id, userId) =>
    apiFetch(`/productions/${id}/team/${userId}`, { method: 'DELETE' }),
  updateTeamMember: (id, userId, data) =>
    apiFetch(`/productions/${id}/team/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  notify: (id, data) =>
    apiFetch(`/productions/${id}/notify`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

export const videos = {
  list: (productionId) => apiFetch(`/productions/${productionId}/videos`),
  upload: (productionId, formData, onProgress) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const url = `${API_BASE}/productions/${productionId}/videos`;
      xhr.open('POST', url);
      const token = getToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch {
            resolve(xhr.responseText);
          }
        } else {
          reject(new Error(xhr.responseText || xhr.statusText));
        }
      };
      xhr.onerror = () => reject(new Error('Network error'));
      xhr.send(formData);
    }),
  addGoogleDrive: (productionId, data) =>
    apiFetch(`/productions/${productionId}/videos/google-drive`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  uploadThumbnail: (videoId, formData) =>
    apiFetch(`/videos/${videoId}/thumbnail`, {
      method: 'POST',
      body: formData,
    }),
  getStreamUrl: (videoId, options = {}) => {
    const token = getToken();
    const base = `${API_BASE}/videos/${videoId}/stream`;
    const params = new URLSearchParams();
    if (token) params.set('token', token);
    if (options.gdriveToken) params.set('gdrive', options.gdriveToken);
    if (options._t) params.set('_t', options._t);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  },
  getDownloadUrl: (videoId, options = {}) => {
    const token = getToken();
    const base = `${API_BASE}/videos/${videoId}/stream`;
    const params = new URLSearchParams();
    if (token) params.set('token', token);
    params.set('download', '1');
    if (options.gdriveToken) params.set('gdrive', options.gdriveToken);
    return `${base}?${params.toString()}`;
  },
  delete: (videoId) => apiFetch(`/videos/${videoId}`, { method: 'DELETE' }),
};

export const comments = {
  list: (videoId) => apiFetch(`/videos/${videoId}/comments`),
  create: (videoId, data) =>
    apiFetch(`/videos/${videoId}/comments`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id, data) =>
    apiFetch(`/comments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (id) => apiFetch(`/comments/${id}`, { method: 'DELETE' }),
  uploadImage: (commentId, formData) =>
    apiFetch(`/comments/${commentId}/image`, {
      method: 'POST',
      body: formData,
    }),
  getImageUrl: (commentId) => {
    const token = getToken();
    const base = `${API_BASE}/comments/${commentId}/image`;
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  },
};

export const ai = {
  summarize: (productionId) =>
    apiFetch(`/productions/${productionId}/ai/summarize`, { method: 'POST' }),
  themes: (productionId) =>
    apiFetch(`/productions/${productionId}/ai/themes`, { method: 'POST' }),
  revisionNotes: (productionId) =>
    apiFetch(`/productions/${productionId}/ai/revision-notes`, { method: 'POST' }),
};

export const admin = {
  getPendingUsers: () => apiFetch('/admin/users/pending'),
  approveUser: (id) => apiFetch(`/admin/users/${id}/approve`, { method: 'POST' }),
  rejectUser: (id) => apiFetch(`/admin/users/${id}/reject`, { method: 'POST' }),
  getAllUsers: (params) => {
    const q = params ? new URLSearchParams(params).toString() : '';
    return apiFetch(`/admin/users${q ? `?${q}` : ''}`);
  },
  getStats: () => apiFetch('/admin/stats'),
  updateUserRole: (id, roleId) =>
    apiFetch(`/admin/users/${id}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role_id: roleId }),
    }),
  deleteUser: (id) => apiFetch(`/admin/users/${id}`, { method: 'DELETE' }),
  getAllProductions: (params) => {
    const q = params ? new URLSearchParams(params).toString() : '';
    return apiFetch(`/admin/productions${q ? `?${q}` : ''}`);
  },
  getAuditLog: (params) => {
    const q = params ? new URLSearchParams(params).toString() : '';
    return apiFetch(`/admin/audit-log${q ? `?${q}` : ''}`);
  },
  getSettings: () => apiFetch('/admin/settings'),
  updateSettings: (data) =>
    apiFetch('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getUploadLimit: () => apiFetch('/admin/upload-limit'),
};

export const invitations = {
  send: (productionId, data) =>
    apiFetch(`/productions/${productionId}/invitations`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getByProduction: (productionId) =>
    apiFetch(`/productions/${productionId}/invitations`),
  delete: (productionId, invitationId) =>
    apiFetch(`/productions/${productionId}/invitations/${invitationId}`, { method: 'DELETE' }),
  resend: (productionId, invitationId) =>
    apiFetch(`/productions/${productionId}/invitations/${invitationId}/resend`, { method: 'POST' }),
  accept: (token) =>
    apiFetch(`/invitations/${token}/accept`, { method: 'POST' }),
  getByToken: (token) => apiFetch(`/invitations/${token}`),
};
