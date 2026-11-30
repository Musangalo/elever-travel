// Client bills: a custom bill made by Elever staff for a trip (bill.html), paid through a
// Pesapal link that staff send to the client. Stored in the same ORDERS KV as shop orders,
// under "bill:<ref>".
import { refreshPayment } from './pesapal.js';

const DAY = 86400;

// Currencies a bill can be raised in. UGX has no cents; USD bills are kept to 2 decimals.
export const CURRENCIES = { UGX: 0, USD: 2 };

export function billKey(ref) { return 'bill:' + ref; }

export function isBillRef(ref) { return /^BILL-/.test(ref || ''); }

// Secret part of the client's invoice link (invoice.html?ref=...&k=...), so nobody can
// read a bill by guessing its reference.
export function newBillKey() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function keyMatches(bill, key) {
  const a = String((bill && bill.key) || '');
  const b = String(key || '');
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function newBillRef() {
  return 'BILL-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();
}

// Small summary stored as KV metadata so the staff list needs one read, not one per bill.
function summary(bill) {
  return {
    ref: bill.ref,
    status: bill.status,
    total: bill.total,
    currency: bill.currency,
    createdAt: bill.createdAt,
    name: bill.client.name.slice(0, 40),
    phone: (bill.client.phone || '').slice(0, 20),
    title: (bill.title || '').slice(0, 60),
  };
}

export async function saveBill(env, bill) {
  // Unpaid bills are forgotten after 90 days (trips are often billed well ahead); paid ones are kept.
  const opts = { metadata: summary(bill) };
  if (bill.status !== 'COMPLETED') opts.expirationTtl = 90 * DAY;
  await env.ORDERS.put(billKey(bill.ref), JSON.stringify(bill), opts);
}

export async function loadBill(env, ref) {
  if (!/^BILL-[A-Za-z0-9_.:-]{1,45}$/.test(ref || '')) return null;
  const raw = await env.ORDERS.get(billKey(ref));
  return raw ? JSON.parse(raw) : null;
}

// A cancelled bill stays cancelled unless money did arrive after all (then staff must see it).
export function refreshBill(env, bill) {
  if (!bill || bill.status !== 'CANCELLED') return refreshPayment(env, bill, saveBill);
  return refreshPayment(env, bill, (e, b) => (b.status === 'COMPLETED' || b.status === 'AMOUNT_MISMATCH' ? saveBill(e, b) : null))
    .then((b) => { if (b.status !== 'COMPLETED' && b.status !== 'AMOUNT_MISMATCH') b.status = 'CANCELLED'; return b; });
}
