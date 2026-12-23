import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatCurrencyAmount, paymentMethodLabel, resolveSellerPrice } from '../lib/formatters';
import type {
  CartItem,
  Currency,
  ExchangeRates,
  Locale,
  Order,
  PaymentMethod,
  ShippingMethod,
  UserPublic,
} from '../types/mercado';
import { t } from '../i18n/translations';

interface Props {
  items: CartItem[];
  shippingMethods: ShippingMethod[];
  couponCode: string;
  affiliateCode: string;
  locale: Locale;
  currency: Currency;
  dualCurrency: boolean;
  rates: ExchangeRates;
  user: UserPublic | null;
  onRequireAuth: () => void;
  onBack: () => void;
  onOrderCreated: (order: Order) => void;
}

export function CheckoutView({
  items,
  shippingMethods,
  couponCode,
  affiliateCode,
  locale,
  currency,
  rates,
  user,
  onRequireAuth,
  onBack,
  onOrderCreated,
}: Props) {
  const copy = t(locale);
  const [shippingMethodId, setShippingMethodId] = useState(shippingMethods[0]?.id || 'sm-habana');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('manual_transfer');
  const [recipient, setRecipient] = useState(user?.name || '');
  const [line1, setLine1] = useState('Calle 23 #456 e/ H e I');
  const [city, setCity] = useState('La Habana');
  const [country, setCountry] = useState('CU');
  const [phone, setPhone] = useState('+53 5 555 0100');
  const [receiptReference, setReceiptReference] = useState('');
  const [receiptNote, setReceiptNote] = useState('');
  const [quote, setQuote] = useState<{
    subtotal: number;
    shippingTotal: number;
    discountTotal: number;
    total: number;
    currency: Currency;
    sellerCount: number;
    appliedCoupon?: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.name && !recipient) setRecipient(user.name);
  }, [user, recipient]);

  useEffect(() => {
    if (items.length === 0) return;
    apiFetch<{
      subtotal: number;
      shippingTotal: number;
      discountTotal: number;
      total: number;
      currency: Currency;
      sellerCount: number;
      appliedCoupon?: string;
    }>('/api/v1/checkout/quote', {
      method: 'POST',
      body: JSON.stringify({
        items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, qty: i.qty })),
        currency,
        shippingMethodId,
        couponCode: couponCode || undefined,
      }),
    })
      .then(setQuote)
      .catch(() => setQuote(null));
  }, [items, shippingMethodId, couponCode, currency]);

  const isManual = paymentMethod === 'manual_transfer' || paymentMethod === 'zelle';

  function formatShippingFee(usdPrice: number) {
    if (usdPrice === 0) return locale === 'es' ? 'Gratis' : 'Free';
    if (currency === 'CUP') return formatCurrencyAmount(Math.round(usdPrice * rates.USD_CUP), 'CUP');
    if (currency === 'EUR') return formatCurrencyAmount(Number((usdPrice * rates.USD_EUR).toFixed(2)), 'EUR');
    return formatCurrencyAmount(usdPrice, 'USD');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (isManual && !receiptReference.trim()) {
      setError(
        locale === 'es'
          ? 'Ingresa el número de referencia o confirmación de tu transferencia.'
          : 'Please provide your transfer or Zelle confirmation reference.'
      );
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: Order }>('/api/v1/checkout/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, qty: i.qty })),
          currency,
          shippingMethodId,
          paymentMethod,
          couponCode: couponCode || undefined,
          affiliateCode: affiliateCode || undefined,
          receiptReference: receiptReference || undefined,
          receiptNote: receiptNote || undefined,
          address: { label: 'Principal', recipient, line1, city, country, phone },
        }),
      });
      onOrderCreated(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar tu pedido.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        {locale === 'es' ? 'Volver al catálogo' : 'Back to catalog'}
      </button>

      <h1 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">{copy.checkoutTitle}</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{copy.cartGroupedNote}</p>

      <form onSubmit={handleSubmit} className="mt-8 grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {locale === 'es' ? '1. Dirección de entrega' : '1. Delivery address'}
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {locale === 'es' ? 'Destinatario' : 'Recipient'}
                </label>
                <input
                  required
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {locale === 'es' ? 'Teléfono' : 'Phone'}
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Calle y número / Entre calles' : 'Street address'}
              </label>
              <input
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {locale === 'es' ? 'Ciudad / Municipio' : 'City'}
                </label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {locale === 'es' ? 'País' : 'Country'}
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="CU">Cuba</option>
                  <option value="US">United States</option>
                  <option value="ES">España</option>
                </select>
              </div>
            </div>
          </section>

          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {locale === 'es' ? '2. Método de envío' : '2. Shipping method'}
            </h2>
            {shippingMethods.map((sm) => (
              <label
                key={sm.id}
                className={`flex items-center justify-between rounded-lg border p-3.5 cursor-pointer transition-colors ${
                  shippingMethodId === sm.id
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingMethodId === sm.id}
                    onChange={() => setShippingMethodId(sm.id)}
                    className="accent-blue-600"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{locale === 'es' ? sm.name : sm.nameEn}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {sm.etaDaysMin === sm.etaDaysMax
                        ? `${sm.etaDaysMin} ${locale === 'es' ? 'día' : 'day'}`
                        : `${sm.etaDaysMin}–${sm.etaDaysMax} ${locale === 'es' ? 'días' : 'days'}`}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-medium text-slate-900 dark:text-white tabular-nums">
                  {formatShippingFee(sm.price)}
                </span>
              </label>
            ))}
          </section>

          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              3. {copy.paymentMethod}
            </h2>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {(['manual_transfer', 'zelle', 'cod', 'stripe', 'paypal'] as PaymentMethod[]).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPaymentMethod(pm)}
                  className={`rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                    paymentMethod === pm
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {paymentMethodLabel(pm, locale)}
                </button>
              ))}
            </div>

            {isManual && (
              <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{copy.manualInstructions}</p>
                <div className="text-xs text-slate-800 dark:text-slate-200 font-mono space-y-1">
                  {paymentMethod === 'zelle' ? (
                    <p>Zelle: pagos@mercado-demo.com · Titular: Mercado Escrow LLC</p>
                  ) : (
                    <p>Transfermóvil / BPA: 9204 0000 0000 4412 · Titular: Mercado CU</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {locale === 'es' ? 'Número de comprobante / referencia *' : 'Receipt reference *'}
                  </label>
                  <input
                    required
                    value={receiptReference}
                    onChange={(e) => setReceiptReference(e.target.value)}
                    placeholder="Ej. TM-94821 o ZL-80112"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {locale === 'es' ? 'Nota opcional (titular que envía)' : 'Optional note'}
                  </label>
                  <input
                    value={receiptNote}
                    onChange={(e) => setReceiptNote(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'cod' && (
              <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                {locale === 'es'
                  ? 'Pagas en efectivo al mensajero al recibir tu pedido. El stock queda reservado por 15 minutos.'
                  : 'Pay cash directly to the courier on delivery. Stock is atomically reserved.'}
              </p>
            )}
          </section>
        </div>

        <aside className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {locale === 'es' ? 'Resumen del pedido' : 'Order summary'}
            </h2>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{currency}</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {items.map((it) => {
              const unit = resolveSellerPrice(it.pricesSnapshot, it.priceSnapshot, 'USD', currency);
              return (
                <div key={`${it.productId}-${it.variantId || 'b'}`} className="py-2.5 flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white truncate">{it.titleSnapshot}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {it.sellerName} · ×{it.qty}
                    </p>
                  </div>
                  <span className="font-mono text-slate-900 dark:text-white tabular-nums shrink-0">
                    {formatCurrencyAmount(unit.amount * it.qty, unit.currency)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>{copy.subtotal}</span>
              <span className="font-mono tabular-nums">{formatCurrencyAmount(quote?.subtotal || 0, quote?.currency || currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>
                {copy.shipping} ({quote?.sellerCount || 1} {locale === 'es' ? 'vendedores' : 'sellers'})
              </span>
              <span className="font-mono tabular-nums">{formatCurrencyAmount(quote?.shippingTotal || 0, quote?.currency || currency)}</span>
            </div>
            {(quote?.discountTotal || 0) > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>{copy.discount} ({quote?.appliedCoupon})</span>
                <span className="font-mono tabular-nums">-{formatCurrencyAmount(quote?.discountTotal || 0, quote?.currency || currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-800">
              <span>{copy.total}</span>
              <div className="font-mono tabular-nums">{formatCurrencyAmount(quote?.total || 0, quote?.currency || currency)}</div>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || items.length === 0}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <Lock className="h-4 w-4" />
            {submitting
              ? locale === 'es' ? 'Procesando…' : 'Processing…'
              : user
                ? copy.placeOrder
                : locale === 'es' ? 'Entrar y confirmar pedido' : 'Sign in & place order'}
          </button>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {locale === 'es'
                ? 'Fondos protegidos en custodia hasta 7 días después de la entrega.'
                : 'Funds held in escrow up to 7 days after confirmed delivery.'}
            </span>
          </div>
        </aside>
      </form>
    </div>
  );
}
