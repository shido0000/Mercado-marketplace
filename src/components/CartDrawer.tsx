import { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import type { CartItem, Currency, ExchangeRates, Locale } from '../types/mercado';
import { formatCurrencyAmount, resolveSellerPrice } from '../lib/formatters';
import { t } from '../i18n/translations';

interface Props {
  open: boolean;
  items: CartItem[];
  locale: Locale;
  currency: Currency;
  dualCurrency: boolean;
  rates: ExchangeRates;
  couponCode: string;
  onCouponChange: (code: string) => void;
  onUpdateQty: (productId: string, variantId: string | undefined, qty: number) => void;
  onRemove: (productId: string, variantId: string | undefined) => void;
  onClose: () => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  locale,
  currency,
  dualCurrency,
  couponCode,
  onCouponChange,
  onUpdateQty,
  onRemove,
  onClose,
  onCheckout,
}: Props) {
  const [draftCoupon, setDraftCoupon] = useState(couponCode);
  const copy = t(locale);

  if (!open) return null;

  const grouped = items.reduce<Record<string, { sellerName: string; items: CartItem[] }>>((acc, item) => {
    if (!acc[item.sellerId]) acc[item.sellerId] = { sellerName: item.sellerName, items: [] };
    acc[item.sellerId].items.push(item);
    return acc;
  }, {});

  const getItemUnit = (it: CartItem) =>
    resolveSellerPrice(it.pricesSnapshot, it.priceSnapshot, 'USD', currency);

  const subtotal = items.reduce((sum, it) => sum + getItemUnit(it).amount * it.qty, 0);
  const minCouponOrder = currency === 'CUP' ? 8000 : 25;
  const estDiscount = couponCode.toUpperCase() === 'BIENVENIDO10' && subtotal >= minCouponOrder ? subtotal * 0.1 : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="flex h-full w-full max-w-md flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">{copy.cartTitle}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {items.reduce((a, b) => a + b.qty, 0)} {locale === 'es' ? 'artículos' : 'items'} · {Object.keys(grouped).length} {locale === 'es' ? 'vendedores' : 'sellers'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar carrito"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-white">{copy.cartEmpty}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {locale === 'es' ? 'Agrega productos del catálogo para comenzar.' : 'Add products from the catalog to get started.'}
              </p>
            </div>
          ) : (
            Object.entries(grouped).map(([sellerId, group]) => (
              <div key={sellerId} className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{group.sellerName}</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {locale === 'es' ? 'Envío independiente' : 'Separate shipment'}
                  </span>
                </div>
                {group.items.map((item) => {
                  const unit = getItemUnit(item);
                  const cupPrice = item.pricesSnapshot?.CUP;
                  return (
                    <div key={`${item.productId}-${item.variantId || 'base'}`} className="flex items-start justify-between gap-3 py-1">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{item.titleSnapshot}</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatCurrencyAmount(unit.amount, unit.currency)}
                          {dualCurrency && unit.currency !== 'CUP' && typeof cupPrice === 'number' && cupPrice > 0 && (
                            <span className="ml-2 text-slate-400 dark:text-slate-500">
                              · {formatCurrencyAmount(cupPrice, 'CUP')}
                            </span>
                          )}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.variantId, item.qty - 1)}
                            className="h-7 w-7 flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center font-mono text-xs text-slate-900 dark:text-white tabular-nums">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.variantId, item.qty + 1)}
                            className="h-7 w-7 flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemove(item.productId, item.variantId)}
                            aria-label="Eliminar"
                            className="ml-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="font-mono text-sm font-medium text-slate-900 dark:text-white tabular-nums">
                        {formatCurrencyAmount(unit.amount * item.qty, unit.currency)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-5 py-4 space-y-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{copy.cartGroupedNote}</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={draftCoupon}
                onChange={(e) => setDraftCoupon(e.target.value)}
                placeholder={copy.couponPlaceholder}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white uppercase"
              />
              <button
                type="button"
                onClick={() => onCouponChange(draftCoupon.trim().toUpperCase())}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                {copy.apply}
              </button>
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{copy.subtotal}</span>
                <span className="font-mono tabular-nums">{formatCurrencyAmount(subtotal, currency)}</span>
              </div>
              {estDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>{copy.discount} ({couponCode})</span>
                  <span className="font-mono tabular-nums">-{formatCurrencyAmount(estDiscount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-800">
                <span>{copy.total}</span>
                <span className="font-mono tabular-nums">{formatCurrencyAmount(subtotal - estDiscount, currency)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer transition-colors"
            >
              {copy.goToCheckout}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
