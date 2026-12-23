import type { Currency, ExchangeRates, PaymentMethod, Product, ProductVariant } from '../types/mercado';

export function formatCurrencyAmount(amount: number, currency: Currency): string {
  if (currency === 'CUP') return `${Math.round(amount).toLocaleString('es-CU')} CUP`;
  if (currency === 'EUR') return `€${amount.toFixed(2)}`;
  return `$${amount.toFixed(2)} USD`;
}

export function resolveSellerPrice(
  prices: Partial<Record<Currency, number>> | undefined,
  fallbackAmount: number,
  fallbackCurrency: Currency,
  requestedCurrency: Currency
): { amount: number; currency: Currency; isExplicit: boolean } {
  if (prices && typeof prices[requestedCurrency] === 'number' && prices[requestedCurrency]! > 0) {
    return { amount: prices[requestedCurrency]!, currency: requestedCurrency, isExplicit: true };
  }
  const order: Currency[] = ['USD', 'CUP', 'EUR'];
  for (const c of order) {
    if (prices && typeof prices[c] === 'number' && prices[c]! > 0) {
      return { amount: prices[c]!, currency: c, isExplicit: false };
    }
  }
  return { amount: fallbackAmount, currency: fallbackCurrency, isExplicit: fallbackCurrency === requestedCurrency };
}

export function getProductDisplayPrice(
  product: Pick<Product, 'price' | 'currency' | 'prices'>,
  requestedCurrency: Currency,
  variant?: Pick<ProductVariant, 'price' | 'prices'>
): { amount: number; currency: Currency; isExplicit: boolean } {
  const prices = variant?.prices && Object.keys(variant.prices).length > 0 ? variant.prices : product.prices;
  const fallback = variant ? variant.price : product.price;
  return resolveSellerPrice(prices, fallback, product.currency, requestedCurrency);
}

// Used for order summaries & totals already stored in their currency
export function formatMoney(amount: number, currency: Currency, _rates?: ExchangeRates): string {
  return formatCurrencyAmount(amount, currency);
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
    active: { es: 'Activo', en: 'Active' },
    paused: { es: 'Pausado', en: 'Paused' },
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
  if (['completed', 'delivered', 'confirmed', 'approved', 'paid', 'resolved_seller', 'active'].includes(status)) {
    return 'text-emerald-700 dark:text-emerald-400';
  }
  if (['pending_review', 'pending_cod', 'preparing', 'processing', 'in_transit', 'out_for_delivery', 'assigned', 'open', 'paused'].includes(status)) {
    return 'text-amber-700 dark:text-amber-400';
  }
  if (['rejected', 'cancelled', 'disputed', 'failed'].includes(status)) {
    return 'text-red-700 dark:text-red-400';
  }
  return 'text-slate-600 dark:text-slate-400';
}
