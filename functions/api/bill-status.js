// GET /api/bill-status?ref=BILL-... -- used by bill-complete.html after a client returns
// from Pesapal. Re-checks with Pesapal while the bill is unpaid, and only returns what the
// client already knows from their bill (no email or phone).
import { json, isConfigured } from '../_lib/pesapal.js';
import { loadBill, refreshBill } from '../_lib/bills.js';

export async function onRequestGet({ request, env }) {
  if (!isConfigured(env)) return json({ error: 'Not available.' }, 503);
  const ref = new URL(request.url).searchParams.get('ref');
  try {
    let bill = await loadBill(env, ref);
    if (!bill) return json({ error: 'Bill not found.' }, 404);
    if (bill.status === 'PENDING') bill = await refreshBill(env, bill);
    return json({
      ref: bill.ref,
      status: bill.status,
      total: bill.total,
      currency: bill.currency,
      title: bill.title,
      items: bill.items.map((i) => ({ name: i.name, qty: i.qty })),
    });
  } catch (e) {
    console.error('Bill status failed', e && e.message);
    const body = { error: 'Could not check the payment right now.' };
    if (env.PESAPAL_ENV !== 'live') body.detail = String(e && e.message).slice(0, 400);
    return json(body, 502);
  }
}
