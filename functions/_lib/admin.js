// Staff-only access for /api/admin/*. The ADMIN_KEY secret is sent as "Authorization: Bearer <key>".
import { json } from './pesapal.js';

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Returns an error response to send back, or null when the caller is staff.
export function denyUnlessAdmin(request, env) {
  // Not set up -> behave as if the page doesn't exist.
  if (!env.ADMIN_KEY || !env.ORDERS) return json({ error: 'Not found.' }, 404);
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!safeEqual(given, env.ADMIN_KEY)) return json({ error: 'Wrong key.' }, 401);
  return null;
}
