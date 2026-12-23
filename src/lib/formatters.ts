import type { Currency, ExchangeRates, PaymentMethod } from '../types/mercado';

export function convertPrice(amountUsd: number, currency: Currency, rates: ExchangeRates): number {
  if (currency === 'CUP') return Math.round(amountUsd * rates.USD_CUP);
  if (currency === 'EUR') return Number((amountUsd * rates.USD_EUR).toFixed(2));
  return Number(amountUsd.toFixed(2));
}

export function formatMoney(amountUsd: number, currency: Currency, rates: ExchangeRates): string {
  const val = convertPrice(amountUsd, currency, rates);
  if (currency === 'CUP') return `${val.toLocaleString('es-CU')} CUP`;
  if (currency === 'EUR') return `€${val.toFixed(2)}`;
  return `$${val.toFixed(2)}`;
}

export function formatDualPrice(amountUsd: number, rates: ExchangeRates): string {
  const cup = Math.round(amountUsd * rates.USD_CUP).toLocaleString('es-CU');
  return `${cup} CUP`;
}

export function formatDateShort(iso: string, locale: 'es' | 'en'): string {
  const d = new Date(iso);
  return d.toLocaleDateString(locale === 'es' ? 'es-ES' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function paymentMethodLabel(method: PaymentMethod, locale: 'es' | 'en'): string {
  const labels: Record<PaymentMethod, { es: string; en: string }> = {
    manual_transfer: { es: 'Transferencia manual', en: 'Manual bank transfer' },
    zelle: { es: 'Zelle (comprobante)', en: 'Zelle (receipt)' },
    cod: { es: 'Efectivo contra entrega', en: 'Cash on delivery' },
    stripe: { es: 'Tarjeta (Stripe)', en: 'Card (Stripe)' },
    paypal: { es: 'PayPal', en: 'PayPal' },
  };
  return labels[method][locale];
}

export function statusLabel(status: string, locale: 'es' | 'en'): string {
  const map: Record<string, { es: string; en: string }> = {
    pending: { es: 'Pendiente', en: 'Pending' },
    pending_payment: { es: 'Pago pendiente', en: 'Pending payment' },
    pending_review: { es: 'En revisión', en: 'Under review' },
    pending_cod: { es: 'Contra entrega', en: 'Cash on delivery' },
    processing: { es: 'En preparación', en: 'Processing' },
    preparing: { es: 'Preparando', en: 'Preparing' },
    shipped: { es: 'Enviado', en: 'Shipped' },
    assigned: { es: 'Asignado', en: 'Assigned' },
    picked_up: { es: 'Recogido', en: 'Picked up' },
    in_transit: { es: 'En tránsito', en: 'In transit' },
    out_for_delivery: { es: 'En camino', en: 'Out for delivery' },
    delivered: { es: 'Entregado', en: 'Delivered' },
    completed: { es: 'Completado', en: 'Completed' },
    confirmed: { es: 'Confirmado', en: 'Confirmed' },
    rejected: { es: 'Rechazado', en: 'Rejected' },
    cancelled: { es: 'Cancelado', en: 'Cancelled' },
    disputed: { es: 'En disputa', en: 'Disputed' },
    open: { es: 'Abierta', en: 'Open' },
    resolved_buyer: { es: 'Favor comprador', en: 'Buyer refunded' },
    resolved_seller: { es: 'Favor vendedor', en: 'Released to seller' },
    resolved_partial: { es: 'Reembolso parcial', en: 'Partial refund' },
    closed: { es: 'Cerrada', en: 'Closed' },
    approved: { es: 'Aprobado', en: 'Approved' },
    paid: { es: 'Pagado', en: 'Paid' },
  };
  return map[status]?.[locale] || status;
}

export function statusTone(status: string): string {
  if (['completed', 'delivered', 'confirmed', 'approved', 'paid', 'resolved_seller'].includes(status)) {
    return 'text-emerald-700';
  }
  if (['pending_review', 'pending_cod', 'preparing', 'processing', 'in_transit', 'out_for_delivery', 'assigned', 'open'].includes(status)) {
    return 'text-amber-700';
  }
  if (['rejected', 'cancelled', 'disputed', 'failed'].includes(status)) {
    return 'text-red-700';
  }
  return 'text-slate-600';
}
