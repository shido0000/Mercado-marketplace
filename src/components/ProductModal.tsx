import { useEffect, useState } from 'react';
import { Eye, MessageSquare, ShieldCheck, Star, Store, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  formatCurrencyAmount,
  formatDateShort,
  getProductDisplayPrice,
} from '../lib/formatters';
import type { Currency, ExchangeRates, Locale, Product, Review, Seller } from '../types/mercado';
import { ProductVisual } from './ProductVisual';
import { t } from '../i18n/translations';

interface Props {
  productSlug: string | null;
  locale: Locale;
  currency: Currency;
  dualCurrency: boolean;
  rates: ExchangeRates;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    variantId?: string,
    variantPrice?: number,
    variantPrices?: Partial<Record<Currency, number>>
  ) => void;
  onBuyNow: (
    product: Product,
    variantId?: string,
    variantPrice?: number,
    variantPrices?: Partial<Record<Currency, number>>
  ) => void;
  onChatSeller: (sellerId: string, productId: string) => void;
  onViewStore?: (sellerSlug: string) => void;
}

export function ProductModal({
  productSlug,
  locale,
  currency,
  dualCurrency,
  onClose,
  onAddToCart,
  onBuyNow,
  onChatSeller,
  onViewStore,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);
  const copy = t(locale);

  useEffect(() => {
    if (!productSlug) return;
    setLoading(true);
    apiFetch<{ product: Product; seller: Seller; reviews: Review[] }>(`/api/v1/products/${productSlug}`)
      .then((res) => {
        setProduct(res.product);
        setSeller(res.seller);
        setReviews(res.reviews);
        setSelectedVariantId(res.product.variants[0]?.id);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [productSlug]);

  if (!productSlug) return null;

  const activeVariant = product?.variants.find((v) => v.id === selectedVariantId);
  const displayResolved = product
    ? getProductDisplayPrice(product, currency, activeVariant)
    : { amount: 0, currency, isExplicit: true };
  const activePricesMap = activeVariant?.prices && Object.keys(activeVariant.prices).length > 0
    ? activeVariant.prices
    : product?.prices;
  const availableStock = activeVariant ? activeVariant.stock : product?.stock || 0;

  const otherCurrencies: Currency[] = (['USD', 'CUP', 'EUR'] as Currency[]).filter(
    (c) => c !== displayResolved.currency && activePricesMap && typeof activePricesMap[c] === 'number' && activePricesMap[c]! > 0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-6 py-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Store className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            <span>
              {seller ? `${seller.storeName} · ${seller.city}` : locale === 'es' ? 'Cargando detalle…' : 'Loading item…'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading || !product ? (
          <div className="p-8 grid md:grid-cols-2 gap-8">
            <div className="aspect-[4/3] rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="space-y-4">
              <div className="h-6 w-3/4 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
              <div className="h-8 w-1/3 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
              <div className="h-24 w-full rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            </div>
          </div>
        ) : (
          <div className="p-6 md:p-8">
            <div className="grid md:grid-cols-2 gap-8 items-start">
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                <ProductVisual product={product} className="aspect-[4/3]" />
              </div>

              <div className="space-y-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{product.type === 'digital' ? copy.filterDigital : product.type === 'service' ? copy.filterService : copy.filterPhysical}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{product.sku}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 font-mono tabular-nums">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      {product.ratingAvg.toFixed(1)} ({product.ratingCount})
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white leading-snug">
                    {locale === 'es' ? product.title : product.titleEn}
                  </h2>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatCurrencyAmount(displayResolved.amount, displayResolved.currency)}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {locale === 'es' ? 'Precio de la tienda' : 'Store price'}
                    </span>
                  </div>

                  {(dualCurrency || otherCurrencies.length > 0) && otherCurrencies.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {otherCurrencies.map((oc) => (
                        <span key={oc}>
                          {formatCurrencyAmount(activePricesMap![oc]!, oc)}
                        </span>
                      ))}
                    </div>
                  )}

                  {!displayResolved.isExplicit && (
                    <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                      {locale === 'es'
                        ? `El dueño de la tienda fijó este artículo en ${displayResolved.currency}.`
                        : `Store owner listed this item in ${displayResolved.currency}.`}
                    </p>
                  )}

                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {product.type === 'digital'
                      ? locale === 'es' ? 'Descarga digital inmediata' : 'Instant digital delivery'
                      : availableStock > 0
                        ? `${availableStock} ${copy.inStock}`
                        : copy.outOfStock}
                  </p>
                </div>

                {product.variants.length > 1 && (
                  <div>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                      {locale === 'es' ? 'Opciones disponibles' : 'Options'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((v) => {
                        const vPrice = getProductDisplayPrice(product, currency, v);
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVariantId(v.id)}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                              selectedVariantId === v.id
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                            }`}
                          >
                            {v.name} · {formatCurrencyAmount(vPrice.amount, vPrice.currency)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {locale === 'es' ? product.description : product.descriptionEn}
                </p>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={availableStock <= 0 && product.type !== 'digital'}
                    onClick={() => {
                      onBuyNow(product, selectedVariantId, displayResolved.amount, activePricesMap);
                      onClose();
                    }}
                    className="flex-1 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    {copy.buyNow}
                  </button>
                  <button
                    type="button"
                    disabled={availableStock <= 0 && product.type !== 'digital'}
                    onClick={() => onAddToCart(product, selectedVariantId, displayResolved.amount, activePricesMap)}
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    {copy.addToCart}
                  </button>
                </div>

                {seller && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-4 text-xs">
                    <div>
                      <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>{seller.storeName}</span>
                      </div>
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                        {seller.city} · {copy.responseAvg} {seller.responseTimeMin} {copy.minutes}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {onViewStore && (
                        <button
                          type="button"
                          onClick={() => { onViewStore(seller.slug); onClose(); }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {copy.viewStore}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => { onChatSeller(seller.id, product.id); onClose(); }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        {copy.chatWithSeller}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-10 border-t border-slate-200 dark:border-slate-800 pt-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {locale === 'es' ? 'Reseñas verificadas' : 'Verified reviews'} ({reviews.length})
              </h3>
              {reviews.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  {locale === 'es' ? 'Aún no hay reseñas aprobadas para este artículo.' : 'No approved reviews yet for this item.'}
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="py-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-900 dark:text-white">{rev.buyerName}</span>
                        <span>{formatDateShort(rev.createdAt, locale)}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                        {rev.title} · <span className="font-mono text-amber-600 dark:text-amber-400">{rev.rating}/5</span>
                      </p>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{rev.body}</p>
                      {rev.reply && (
                        <div className="mt-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {locale === 'es' ? 'Respuesta del vendedor: ' : 'Seller reply: '}
                          </span>
                          {rev.reply.body}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
