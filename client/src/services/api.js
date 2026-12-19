/*
 * Central place for talking to the backend.
 *
 * This is only a thin fetch helper. It does NOT define endpoints, store
 * tokens, or send credentials: those belong to later tasks (T-11, T-12).
 * Feature code should add small functions in this folder, for example
 * services/requests.js, that call `apiRequest`.
 *
 * Base URL: set VITE_API_URL in client/.env (see client/.env.example).
 * The Express server in server/index.js listens on port 5001 by default.
 */
const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:5001/api').replace(
  /\/$/,
  '',
)

/** Error thrown for network failures and non-2xx responses. */
export class ApiError extends Error {
  constructor(message, { status = 0, data = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status // 0 means the server could not be reached
    this.data = data // parsed JSON body, if the server sent one
  }
}

/**
 * Send a JSON request and return the parsed JSON body.
 * @param {string} path    Path starting with "/", for example "/health".
 * @param {object} options { method, body, headers, signal }. `body` is a plain object.
 * @throws {ApiError}
 */
export async function apiRequest(path, { method = 'GET', body, headers = {}, signal } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('Cannot reach the server. Check your connection and try again.')
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    // Empty or non-JSON body: leave data as null.
  }

  if (!response.ok) {
    throw new ApiError(data?.message ?? `Request failed with status ${response.status}`, {
      status: response.status,
      data,
    })
  }

  return data
}
