// GET /api/bill-status?ref=BILL-... -- used by bill-complete.html after a client returns
// from Pesapal. Re-checks with Pesapal while the bill is unpaid, and only returns what the
// client already knows from their bill (no email or phone). Once paid, a caller holding
// the Pesapal tracking id also gets the details for a PDF receipt (see below).
import { json, isConfigured } from '../_lib/pesapal.js';
import { loadBill, refreshBill } from '../_lib/bills.js';

export async function onRequestGet({ request, env }) {
  if (!isConfigured(env)) return json({ error: 'Not available.' }, 503);
  const url = new URL(request.url);
  const ref = url.searchParams.get('ref');
  try {
    let bill = await loadBill(env, ref);
    if (!bill) return json({ error: 'Bill not found.' }, 404);
    if (bill.status === 'PENDING') bill = await refreshBill(env, bill);
    const out = {
      ref: bill.ref,
      status: bill.status,
      total: bill.total,
      currency: bill.currency,
      title: bill.title,
      items: bill.items.map((i) => ({ name: i.name, qty: i.qty })),
    };
    // The client coming back from Pesapal has the order's tracking id in the address bar.
    // Only with it (not the guessable reference alone) do we hand over what the PDF receipt
    // needs, including the invoice link so they can reopen their receipt later.
    const tid = url.searchParams.get('tid');
    if (bill.status === 'COMPLETED' && tid && bill.trackingId && tid === bill.trackingId) {
      out.receipt = {
        clientName: bill.client.name,
        items: bill.items.map((i) => ({ name: i.name, qty: i.qty, unitPrice: i.unitPrice })),
        createdAt: bill.createdAt,
        paidAt: bill.updatedAt,
        confirmationCode: bill.confirmationCode,
        invoicePath: bill.key ? '/invoice.html?ref=' + encodeURIComponent(bill.ref) + '&k=' + bill.key : undefined,
      };
    }
    return json(out);
  } catch (e) {
    console.error('Bill status failed', e && e.message);
    const body = { error: 'Could not check the payment right now.' };
    if (env.PESAPAL_ENV !== 'live') body.detail = String(e && e.message).slice(0, 400);
    return json(body, 502);
  }
}
