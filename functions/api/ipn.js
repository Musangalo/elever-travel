// /api/ipn -- Pesapal calls this when a payment changes status (shop orders and client bills).
// It only tells us WHICH order changed. We then ask Pesapal directly what the
// status is, so a forged call can't mark an order as paid.
import { json, isConfigured, loadOrder, refreshOrder } from '../_lib/pesapal.js';
import { isBillRef, loadBill, refreshBill } from '../_lib/bills.js';

async function handle(request, env) {
  const url = new URL(request.url);
  const trackingId = url.searchParams.get('OrderTrackingId') || '';
  const ref = url.searchParams.get('OrderMerchantReference') || '';
  const reply = (status) => json({
    orderNotificationType: 'IPNCHANGE',
    orderTrackingId: trackingId,
    orderMerchantReference: ref,
    status,
  });

  if (!isConfigured(env)) return reply(500);
  try {
    const bill = isBillRef(ref);
    const record = bill ? await loadBill(env, ref) : await loadOrder(env, ref);
    if (!record || (record.trackingId && record.trackingId !== trackingId)) return reply(500);
    await (bill ? refreshBill(env, record) : refreshOrder(env, record));
    return reply(200);
  } catch (e) {
    console.error('IPN failed', e && e.message);
    return reply(500);
  }
}

export const onRequestGet = ({ request, env }) => handle(request, env);
export const onRequestPost = ({ request, env }) => handle(request, env);
