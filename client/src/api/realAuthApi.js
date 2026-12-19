import apiClient from './axios';

/**
 * Map a raw backend user object into the frontend's canonical user shape:
 * `{ id, name, email, role }`.
 *
 * @param {Record<string, any>} rawUser
 * @returns {{ id: string, name: string, email: string, role: string }}
 */
function mapUser(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') {
    throw new Error('Server response is missing user details.');
  }

  return {
    id: String(rawUser.id ?? rawUser._id ?? ''),
    name: rawUser.name ?? rawUser.fullName ?? '',
    email: rawUser.email ?? '',
    role: rawUser.role ?? 'student',
  };
}

/**
 * ADAPTER: Single place to adjust if the real backend uses different field names
 * (for example `accessToken` instead of `token`, `_id` instead of `id`,
 * `fullName` instead of `name`, or wraps payloads inside `raw.data`).
 *
 * Internal shape expected by the entire UI:
 * `{ token: string, user: { id: string, name: string, email: string, role: string } }`
 *
 * @param {Record<string, any>} raw
 * @returns {{ token: string, user: { id: string, name: string, email: string, role: string } }}
 */
export function mapAuthResponse(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Received an empty response from the server.');
  }

  const payload = raw.data && typeof raw.data === 'object' ? raw.data : raw;
  const token = payload.token ?? payload.accessToken;
  const rawUser = payload.user;

  if (!token || typeof token !== 'string') {
    throw new Error('Server response is missing an authentication token.');
  }

  return {
    token,
    user: mapUser(rawUser),
  };
}

export const realAuthApi = {
  /**
   * Authenticate an existing user.
   * @param {{ email: string, password: string }} credentials
   */
  async login({ email, password }) {
    const response = await apiClient.post('/auth/login', { email, password });
    return mapAuthResponse(response.data);
  },

  /**
   * Register a new student or staff account.
   * @param {{ name: string, email: string, password: string, role?: string, universityId?: string }} payload
   */
  async register({ name, email, password, role, universityId }) {
    const body = { fullName: name, email, password };
    if (role) body.role = role;
    if (universityId) body.universityId = universityId;

    const response = await apiClient.post('/auth/register', body);
    return mapAuthResponse(response.data);
  },

  /**
   * Restore the currently authenticated user using the stored Bearer token.
   * Adjust the endpoint or response mapping here if the backend uses `/auth/profile`.
   */
  async getCurrentUser() {
    const response = await apiClient.get('/auth/me');
    const raw = response.data;
    if (!raw || typeof raw !== 'object') {
      throw new Error('Received an empty response from the server.');
    }

    const payload = raw.data && typeof raw.data === 'object' ? raw.data : raw;
    return {
      user: mapUser(payload.user ?? payload),
    };
  },
};
