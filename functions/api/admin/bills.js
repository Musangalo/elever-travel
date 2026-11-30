// Client bills for trips (bill.html). Staff only: protected by the ADMIN_KEY secret.
//
// GET  /api/admin/bills              -> list of bills (newest first)
// GET  /api/admin/bills?ref=BILL-... -> one bill in full; re-checks Pesapal while it is unpaid
// POST /api/admin/bills              -> make a bill and a Pesapal payment link
//        { client: {name, email, phone}, title, currency, items: [{name, qty, unitPrice}] }
// POST /api/admin/bills  { action: "cancel", ref } -> stop an unpaid bill's link
//
// Unlike the shop, prices here come from staff (every trip is priced differently),
// so the bill is trusted as typed. The client only ever sees Pesapal's page.
import { json, isConfigured, getToken, getIpnId, submitOrder, cancelOrder } from '../../_lib/pesapal.js';
import { denyUnlessAdmin } from '../../_lib/admin.js';
import { CURRENCIES, newBillRef, newBillKey, saveBill, loadBill, refreshBill } from '../../_lib/bills.js';

const MAX_LINES = 40;
const MAX_QTY = 999;
const MAX_TOTAL = { UGX: 500000000, USD: 150000 };

function clean(text, max) {
  return String(text || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function round(n, decimals) {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

function parseBill(body) {
  const currency = String(body.currency || '').toUpperCase();
  if (!(currency in CURRENCIES)) return { error: 'Choose a currency.' };
  const dp = CURRENCIES[currency];

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) return { error: 'Add at least one item to the bill.' };
  if (rawItems.length > MAX_LINES) return { error: 'A bill can have at most ' + MAX_LINES + ' items.' };
  const items = [];
  for (const line of rawItems) {
    const name = clean(line && line.name, 100);
    const qty = Number(line && line.qty);
    const unitPrice = round(Number(line && line.unitPrice), dp);
    if (!name) return { error: 'Every item needs a description.' };
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { error: 'Check the quantity for "' + name + '".' };
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) return { error: 'Check the price for "' + name + '".' };
    items.push({ name, qty, unitPrice });
  }
  const total = round(items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0), dp);
  if (total > MAX_TOTAL[currency]) return { error: 'That total looks too large. Please check the prices.' };

  const c = body.client || {};
  const client = { name: clean(c.name, 80), email: clean(c.email, 120), phone: clean(c.phone, 20) };
  if (!client.name) return { error: "Enter the client's name." };
  if (!client.email && !client.phone) return { error: 'Enter the client\'s email address or phone number (Pesapal needs one).' };
  if (client.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(client.email)) return { error: 'Check the email address.' };
  if (client.phone && !/^\+?[0-9 ()-]{7,20}$/.test(client.phone)) return { error: 'Check the phone number.' };

  return { bill: { currency, items, total, client, title: clean(body.title, 80) } };
}

export async function onRequestGet({ request, env }) {
  const denied = denyUnlessAdmin(request, env);
  if (denied) return denied;

  const ref = new URL(request.url).searchParams.get('ref');
  if (ref) {
    let bill = await loadBill(env, ref);
    if (!bill) return json({ error: 'Bill not found.' }, 404);
    if (bill.status === 'PENDING' && isConfigured(env)) {
      try { bill = await refreshBill(env, bill); } catch (e) { bill.checkError = 'Could not reach Pesapal just now.'; }
    }
    return json(bill);
  }

  const bills = [];
  let cursor;
  do {
    const page = await env.ORDERS.list({ prefix: 'bill:', cursor });
    for (const k of page.keys) if (k.metadata) bills.push(k.metadata);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor && bills.length < 2000);

  bills.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return json({ bills, payments: isConfigured(env), mode: env.PESAPAL_ENV === 'live' ? 'live' : 'sandbox' });
}

export async function onRequestPost({ request, env }) {
  const denied = denyUnlessAdmin(request, env);
  if (denied) return denied;
  if (!isConfigured(env)) return json({ error: 'Pesapal is not set up yet (keys missing).' }, 503);

  let body;
  try {
    if (Number(request.headers.get('content-length') || 0) > 30000) throw new Error('too large');
    body = await request.json();
  } catch (e) {
    return json({ error: 'Invalid request.' }, 400);
  }

  if (body.action === 'cancel') return cancel(env, body.ref);

  const parsed = parseBill(body);
  if (parsed.error) return json({ error: parsed.error }, 400);

  const ref = newBillRef();
  const origin = new URL(request.url).origin;
  const bill = {
    ref,
    status: 'PENDING',
    key: newBillKey(),
    ...parsed.bill,
    createdAt: new Date().toISOString(),
  };

  try {
    const token = await getToken(env);
    const notificationId = await getIpnId(env, token, origin + '/api/ipn');
    const [firstName, ...rest] = bill.client.name.split(/\s+/);
    const what = bill.title || bill.items.map((i) => i.name).join(', ');
    const billing = { country_code: 'UG', first_name: firstName, last_name: rest.join(' ') };
    if (bill.client.email) billing.email_address = bill.client.email;
    if (bill.client.phone) billing.phone_number = bill.client.phone;

    const result = await submitOrder(env, token, {
      id: ref,
      currency: bill.currency,
      amount: bill.total,
      description: ('Elever Travel ' + ref + ': ' + what).slice(0, 100),
      callback_url: origin + '/bill-complete.html',
      cancellation_url: origin + '/bill-complete.html?ref=' + ref,
      notification_id: notificationId,
      billing_address: billing,
    });
    if (!result || !result.redirect_url || !result.order_tracking_id) throw new Error('No payment link returned');

    bill.trackingId = result.order_tracking_id;
    bill.payUrl = result.redirect_url;
    await saveBill(env, bill);
    return json(bill);
  } catch (e) {
    console.error('Bill failed', e && e.message);
    const out = { error: 'Pesapal did not give a payment link. Please try again.' };
    if (env.PESAPAL_ENV !== 'live') out.detail = String(e && e.message).slice(0, 400);
    return json(out, 502);
  }
}

async function cancel(env, ref) {
  const bill = await loadBill(env, ref);
  if (!bill) return json({ error: 'Bill not found.' }, 404);
  if (bill.status !== 'PENDING') return json({ error: 'Only an unpaid bill can be cancelled.' }, 400);
  try {
    const token = await getToken(env);
    // If the client paid a moment ago, catch that instead of cancelling.
    await refreshBill(env, bill);
    if (bill.status !== 'PENDING') return json({ error: 'This bill is now ' + bill.status + ', so it was not cancelled.', bill }, 409);
    await cancelOrder(env, token, bill.trackingId);
  } catch (e) {
    console.error('Cancel failed', e && e.message);
    return json({ error: 'Pesapal would not cancel this link. It may already be paid; check again in a minute.' }, 502);
  }
  bill.status = 'CANCELLED';
  bill.updatedAt = new Date().toISOString();
  await saveBill(env, bill);
  return json(bill);
}
