// GET /api/admin/orders           -> list of orders (newest first)
// GET /api/admin/orders?ref=ELV-  -> one order in full (items, customer, payment details)
// Protected by the ADMIN_KEY secret, sent as "Authorization: Bearer <key>".
import { json, loadOrder } from '../../_lib/pesapal.js';
import { denyUnlessAdmin } from '../../_lib/admin.js';

export async function onRequestGet({ request, env }) {
  const denied = denyUnlessAdmin(request, env);
  if (denied) return denied;

  const ref = new URL(request.url).searchParams.get('ref');
  if (ref) {
    const order = await loadOrder(env, ref);
    return order ? json(order) : json({ error: 'Order not found.' }, 404);
  }

  const orders = [];
  let cursor;
  do {
    const page = await env.ORDERS.list({ prefix: 'order:', cursor });
    for (const k of page.keys) if (k.metadata) orders.push(k.metadata);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor && orders.length < 2000);

  orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return json({ orders });
}
