// GET /api/invoice?ref=BILL-...&k=<key> -- the client's invoice page (invoice.html).
// Shows what was billed and whether it is paid. Needs the secret key from the link staff
// sent, so a bill can't be read by guessing its reference. Re-checks Pesapal while unpaid.
import { json, isConfigured } from '../_lib/pesapal.js';
import { loadBill, refreshBill, keyMatches } from '../_lib/bills.js';

export async function onRequestGet({ request, env }) {
  if (!env.ORDERS) return json({ error: 'Not available.' }, 503);
  const url = new URL(request.url);
  let bill = await loadBill(env, url.searchParams.get('ref'));
  if (!bill || !keyMatches(bill, url.searchParams.get('k'))) return json({ error: 'Invoice not found.' }, 404);

  if (bill.status === 'PENDING' && isConfigured(env)) {
    try { bill = await refreshBill(env, bill); } catch (e) { console.error('Invoice refresh failed', e && e.message); }
  }
  return json({
    ref: bill.ref,
    status: bill.status,
    title: bill.title,
    clientName: bill.client.name,
    currency: bill.currency,
    total: bill.total,
    items: bill.items.map((i) => ({ name: i.name, qty: i.qty, unitPrice: i.unitPrice })),
    createdAt: bill.createdAt,
    paidAt: bill.status === 'COMPLETED' ? bill.updatedAt : undefined,
    paymentMethod: bill.status === 'COMPLETED' ? bill.paymentMethod : undefined,
    confirmationCode: bill.status === 'COMPLETED' ? bill.confirmationCode : undefined,
    payUrl: bill.status === 'PENDING' ? bill.payUrl : undefined,
  });
}
