
const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api$/, '');

const SESSION_KEYS = {
  user: 'royalSpiceCustomerToken',
  admin: 'royalSpiceAdminToken',
  super_admin: 'royalSpiceSuperAdminToken',
  delivery: 'royalSpiceDeliveryToken'
};

const ACTIVE_ROLE_KEY = 'royalSpiceActiveRole';
const LEGACY_TOKEN_KEY = 'royalSpiceToken';

const DEFAULT_TIMEOUT = 30000;
const UPLOAD_TIMEOUT = 120000;

// Each Chrome tab has its own sessionStorage.
export const token = () => {
  const activeRole = sessionStorage.getItem(ACTIVE_ROLE_KEY);
  const roleTokenKey = SESSION_KEYS[activeRole];

  if (roleTokenKey) {
    return sessionStorage.getItem(roleTokenKey);
  }

  return sessionStorage.getItem(LEGACY_TOKEN_KEY);
};

// Save login session for this tab only.
export const setSession = (role, authToken) => {
  const key = SESSION_KEYS[role];

  if (!key) throw new Error(`Unknown role: ${role}`);
  if (!authToken) throw new Error('Token is missing');

  sessionStorage.setItem(key, authToken);
  sessionStorage.setItem(ACTIVE_ROLE_KEY, role);
};

// Clear only this tab's session.
export const clearSession = (
  role = sessionStorage.getItem(ACTIVE_ROLE_KEY)
) => {
  const key = SESSION_KEYS[role];

  if (key) sessionStorage.removeItem(key);

  if (sessionStorage.getItem(ACTIVE_ROLE_KEY) === role) {
    sessionStorage.removeItem(ACTIVE_ROLE_KEY);
  }

  sessionStorage.removeItem(LEGACY_TOKEN_KEY);
};

// HTTP API error
export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const isPlainObject = (value) =>
  Array.isArray(value) ||
  Object.prototype.toString.call(value) === '[object Object]';

export async function api(path, options = {}) {
  const {
    auth = true,
    headers: customHeaders = {},
    timeout,
    signal,
    body,
    ...fetchOptions
  } = options;

  const headers = new Headers(customHeaders);

  const isFormData =
    typeof FormData !== 'undefined' && body instanceof FormData;

  const requestBody = isPlainObject(body)
    ? JSON.stringify(body)
    : body;

  if (
    typeof requestBody === 'string' &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const authToken = auth ? token() : null;

  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  } else if (!auth) {
    headers.delete('Authorization');
  }

  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout ?? (isFormData ? UPLOAD_TIMEOUT : DEFAULT_TIMEOUT));

  const cancel = () => controller.abort();

  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);

  let response;
  let text;

  try {
    response = await fetch(
      `${API_URL}/${path.replace(/^\/+/, '')}`,
      {
        ...fetchOptions,
        body: requestBody,
        headers,
        signal: controller.signal
      }
    );

    text = await response.text();
  } catch (error) {
    if (timedOut) {
      throw new ApiError(
        'Server took too long to respond. Please try again.'
      );
    }

    if (signal?.aborted) throw error;

    throw new ApiError(
      'Cannot connect to Royal Spice server. Please check backend.'
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }

  let data = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError('Invalid server response', response.status);
    }
  }

  if (!response.ok) {
    if (response.status === 401 && authToken) {
      window.dispatchEvent(
        new CustomEvent('royalSpice:unauthorized')
      );
    }

    throw new ApiError(
      data?.message || `Request failed (${response.status})`,
      response.status,
      data
    );
  }

  return data;
}
