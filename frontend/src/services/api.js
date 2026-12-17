const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');

export const TOKEN_STORAGE_KEY = 'pl_token';

export const API_ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  NOT_FOUND: 'NOT_FOUND',
  RATE_LIMITED: 'RATE_LIMITED',
  ML_UNAVAILABLE: 'ML_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  NETWORK: 'NETWORK',
  INVALID_TOKEN: 'INVALID_TOKEN',
  STORAGE_UNAVAILABLE: 'STORAGE_UNAVAILABLE',
});

let unauthorizedHandler = null;

export function setOnUnauthorized(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor({ status = 0, code = API_ERROR_CODES.INTERNAL_ERROR, message = 'Something went wrong.', details = {} }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details || {};
  }
}

export function setStoredToken(token) {
  if (typeof token !== 'string' || token.trim().length === 0) {
    throw new ApiError({
      status: 0,
      code: API_ERROR_CODES.INVALID_TOKEN,
      message: 'Received an invalid session token.',
      details: {},
    });
  }

  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    throw new ApiError({
      status: 0,
      code: API_ERROR_CODES.STORAGE_UNAVAILABLE,
      message: "Your account was created, but this browser couldn't save your login. Please log in on the next page.",
      details: {},
    });
  }
}

export function clearStoredToken() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}

async function request(path, { method = 'GET', body, protectedRoute = false, skipUnauthorizedHandler = false } = {}) {
  const headers = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = protectedRoute ? getStoredToken() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError({
      status: 0,
      code: API_ERROR_CODES.NETWORK,
      message: "Can't reach the server. Check your connection and try again.",
      details: {},
    });
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errObj = data && typeof data === 'object' && data.error ? data.error : {};
    const apiError = new ApiError({
      status: response.status,
      code: errObj.code || (response.status === 401 ? API_ERROR_CODES.UNAUTHORIZED : API_ERROR_CODES.INTERNAL_ERROR),
      message: errObj.message || 'Something went wrong. Please try again.',
      details: errObj.details || {},
    });

    if (response.status === 401 && protectedRoute && !skipUnauthorizedHandler) {
      clearStoredToken();
      if (unauthorizedHandler) {
        unauthorizedHandler(apiError);
      }
    }

    throw apiError;
  }

  return data;
}

export function register(email, password) {
  return request('/api/auth/register', {
    method: 'POST',
    body: { email, password },
  });
}

export function login(email, password) {
  return request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function me({ skipUnauthorizedHandler = false } = {}) {
  return request('/api/auth/me', {
    method: 'GET',
    protectedRoute: true,
    skipUnauthorizedHandler,
  });
}

export function getHistory({ limit = 20, before } = {}) {
  const params = new URLSearchParams();
  if (limit !== undefined && limit !== null) {
    params.set('limit', String(limit));
  }
  if (before) {
    params.set('before', before);
  }
  const query = params.toString();
  return request(`/api/history${query ? `?${query}` : ''}`, {
    method: 'GET',
    protectedRoute: true,
  });
}

export function getScan(scanId) {
  return request(`/api/scan/${encodeURIComponent(scanId)}`, {
    method: 'GET',
    protectedRoute: true,
  });
}

export function explainScan(scanId) {
  return request('/api/explain', {
    method: 'POST',
    body: { scanId },
    protectedRoute: true,
  });
}

export function sendFeedback(scanId, agree, comment) {
  const payload = {
    scanId,
    agree: Boolean(agree),
  };
  if (typeof comment === 'string' && comment.trim().length > 0) {
    payload.comment = comment.trim();
  }
  return request('/api/feedback', {
    method: 'POST',
    body: payload,
    protectedRoute: true,
  });
}
