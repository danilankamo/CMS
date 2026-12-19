/**
 * Centralized role-to-route mapping for post-auth redirects and route guards.
 * Role strings must match the API contract exactly.
 */

export const ROLE_ROUTES = {
  student: '/new-request',
  staff: '/new-request',
  technician: '/technician',
  admin: '/admin',
};

/**
 * Return the default landing path for a given user role.
 * Falls back to /dashboard for any unrecognized non-empty role.
 *
 * @param {string | undefined | null} role
 * @returns {string}
 */
export function getDefaultRouteForRole(role) {
  if (!role) return '/login';
  return ROLE_ROUTES[role] || '/dashboard';
}
