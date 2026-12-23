import { useState } from 'react';
import { apiFetch } from '../lib/api';
import { formatDateShort, formatMoney, paymentMethodLabel, statusLabel, statusTone } from '../lib/formatters';
import type { Currency, ExchangeRates, Locale, Order, UserPublic } from '../types/mercado';
import { t } from '../i18n/translations';

interface Props {
  orders: Order[];
  user: UserPublic | null;
  locale: Locale;
  currency: Currency;
  rates: ExchangeRates;
  onRefresh: () => void;
  onTrackCode: (code: string) => void;
  onRequireAuth: () => void;
}

export function OrdersView({
  orders,
  user,
  locale,
  currency,
  rates,
  onRefresh,
  onTrackCode,
  onRequireAuth,
}: Props) {
  const copy = t(locale);
  const [disputeOrder, setDisputeOrder] = useState<Order | null>(null);
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [reason, setReason] = useState('Producto defectuoso o incompleto');
  const [desc, setDesc] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [feedback, setFeedback] = useState('');

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">{copy.ordersTitle}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {locale === 'es'
            ? 'Inicia sesión para consultar tus pedidos, confirmar entregas o abrir disputas.'
            : 'Sign in to view your orders, confirm deliveries, or open disputes.'}
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
        >
          {copy.signIn}
        </button>
      </div>
    );
  }

  async function confirmDelivery(id: string) {
    await apiFetch(`/api/v1/orders/${id}/confirm-delivery`, { method: 'POST' });
    setFeedback(locale === 'es' ? 'Entrega confirmada. Fondos liberados al vendedor.' : 'Delivery confirmed. Escrow released.');
    onRefresh();
  }

  async function submitDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!disputeOrder) return;
    await apiFetch('/api/v1/disputes', {
      method: 'POST',
      body: JSON.stringify({ orderId: disputeOrder.id, reason, description: desc }),
    });
    setDisputeOrder(null);
    setDesc('');
    setFeedback(locale === 'es' ? 'Disputa abierta. Soporte revisará el caso.' : 'Dispute opened for review.');
    onRefresh();
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewOrder) return;
    const prodId = reviewOrder.sellerOrders[0]?.items[0]?.productId;
    if (!prodId) return;
    await apiFetch('/api/v1/reviews', {
      method: 'POST',
      body: JSON.stringify({ productId: prodId, orderId: reviewOrder.id, rating, title: reviewTitle, body: reviewBody }),
    });
    setReviewOrder(null);
    setReviewTitle('');
    setReviewBody('');
    setFeedback(locale === 'es' ? 'Reseña enviada a cola de moderación.' : 'Review submitted for moderation.');
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
      <div className="flex items-end justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{copy.ordersTitle}</h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {orders.length} {locale === 'es' ? 'órdenes registradas' : 'orders found'}
          </p>
        </div>
      </div>

      {feedback && (
        <div role="status" aria-live="polite" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="py-16 text-center text-sm text-slate-500">
          {locale === 'es' ? 'Todavía no tienes pedidos.' : 'You have no orders yet.'}
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">{order.orderNumber}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className={`font-medium ${statusTone(order.status)}`}>{statusLabel(order.status, locale)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatDateShort(order.createdAt, locale)} · {paymentMethodLabel(order.paymentMethod, locale)} ({statusLabel(order.paymentStatus, locale)})
                  </p>
                </div>
                <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {formatMoney(order.total, currency, rates)}
                </div>
              </div>

              <div className="mt-3 divide-y divide-slate-100">
                {order.sellerOrders.map((so) => (
                  <div key={so.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-900">{so.sellerName}</p>
                      <p className="text-xs text-slate-600">
                        {so.items.map((it) => `${it.qty}× ${it.titleSnapshot}`).join(', ')}
                      </p>
                      <button
                        type="button"
                        onClick={() => onTrackCode(so.shipment.trackingCode)}
                        className="mt-1 font-mono text-xs text-blue-700 hover:underline cursor-pointer"
                      >
                        {so.shipment.trackingCode} · {statusLabel(so.shipment.status, locale)}
                      </button>
                    </div>
                    <div className="text-right text-xs text-slate-500 tabular-nums">
                      <div>{locale === 'es' ? 'Custodia' : 'Escrow'}: {so.escrowStatus === 'released' ? (locale === 'es' ? 'Liberada' : 'Released') : (locale === 'es' ? 'Retenida' : 'Held')}</div>
                      <div className="font-mono mt-0.5">{locale === 'es' ? 'Comisión' : 'Fee'}: {(so.commissionRate * 100).toFixed(0)}%</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                {['shipped', 'delivered', 'processing'].includes(order.status) && (
                  <button
                    type="button"
                    onClick={() => confirmDelivery(order.id)}
                    className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                  >
                    {copy.confirmDelivery}
                  </button>
                )}
                {['delivered', 'completed'].includes(order.status) && (
                  <>
                    <button
                      type="button"
                      onClick={() => setReviewOrder(order)}
                      className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      {copy.writeReview}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisputeOrder(order)}
                      className="rounded-lg border border-red-200 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      {copy.openDispute}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {disputeOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitDispute} className="w-full max-w-md rounded-xl bg-white p-6 border border-slate-200 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {copy.openDispute} · {disputeOrder.orderNumber}
            </h3>
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              minLength={10}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={locale === 'es' ? 'Describe lo ocurrido…' : 'Describe what happened…'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDisputeOrder(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium cursor-pointer">
                {locale === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button type="submit" className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                {locale === 'es' ? 'Enviar disputa' : 'Submit dispute'}
              </button>
            </div>
          </form>
        </div>
      )}

      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitReview} className="w-full max-w-md rounded-xl bg-white p-6 border border-slate-200 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {copy.writeReview} · {reviewOrder.orderNumber}
            </h3>
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value={5}>5 / 5</option>
              <option value={4}>4 / 5</option>
              <option value={3}>3 / 5</option>
              <option value={2}>2 / 5</option>
              <option value={1}>1 / 5</option>
            </select>
            <input
              required
              minLength={3}
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder={locale === 'es' ? 'Título breve' : 'Short title'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              minLength={10}
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              placeholder={locale === 'es' ? 'Cuéntanos tu experiencia…' : 'Share your experience…'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewOrder(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium cursor-pointer">
                {locale === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                {locale === 'es' ? 'Publicar reseña' : 'Submit review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
