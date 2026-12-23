import { useEffect, useState } from 'react';
import { MessageSquare, ShieldCheck, Star, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatDateShort, formatDualPrice, formatMoney } from '../lib/formatters';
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
  onAddToCart: (product: Product, variantId?: string, variantPrice?: number) => void;
  onBuyNow: (product: Product, variantId?: string, variantPrice?: number) => void;
  onChatSeller: (sellerId: string, productId: string) => void;
}

export function ProductModal({
  productSlug,
  locale,
  currency,
  dualCurrency,
  rates,
  onClose,
  onAddToCart,
  onBuyNow,
  onChatSeller,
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
  const displayPrice = activeVariant ? activeVariant.price : product?.price || 0;
  const availableStock = activeVariant ? activeVariant.stock : product?.stock || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <span className="text-xs font-medium text-slate-500">
            {seller ? `${seller.storeName} · ${seller.city}` : locale === 'es' ? 'Cargando detalle…' : 'Loading item…'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading || !product ? (
          <div className="p-8 grid md:grid-cols-2 gap-8">
            <div className="aspect-[4/3] rounded-lg bg-slate-100 animate-pulse" />
            <div className="space-y-4">
              <div className="h-6 w-3/4 rounded bg-slate-100 animate-pulse" />
              <div className="h-8 w-1/3 rounded bg-slate-100 animate-pulse" />
              <div className="h-24 w-full rounded bg-slate-100 animate-pulse" />
            </div>
          </div>
        ) : (
          <div className="p-6 md:p-8">
            <div className="grid md:grid-cols-2 gap-8 items-start">
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <ProductVisual product={product} className="aspect-[4/3]" />
              </div>

              <div className="space-y-5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{product.type === 'digital' ? copy.filterDigital : product.type === 'service' ? copy.filterService : copy.filterPhysical}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{product.sku}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-700 font-mono tabular-nums">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      {product.ratingAvg.toFixed(1)} ({product.ratingCount})
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 leading-snug">
                    {locale === 'es' ? product.title : product.titleEn}
                  </h2>
                </div>

                <div>
                  <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatMoney(displayPrice, currency, rates)}
                  </div>
                  {dualCurrency && currency !== 'CUP' && (
                    <p className="font-mono text-xs text-slate-500 tabular-nums mt-0.5">
                      ≈ {formatDualPrice(displayPrice, rates)}
                    </p>
                  )}
                  <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
                    {product.type === 'digital'
                      ? locale === 'es' ? 'Descarga digital inmediata' : 'Instant digital delivery'
                      : availableStock > 0
                        ? `${availableStock} ${copy.inStock}`
                        : copy.outOfStock}
                  </p>
                </div>

                {product.variants.length > 1 && (
                  <div>
                    <p className="text-xs font-medium text-slate-700 mb-2">
                      {locale === 'es' ? 'Opciones disponibles' : 'Options'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                            selectedVariantId === v.id
                              ? 'border-blue-700 bg-blue-50 text-blue-800'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {v.name} · {formatMoney(v.price, currency, rates)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-sm text-slate-600 leading-relaxed">
                  {locale === 'es' ? product.description : product.descriptionEn}
                </p>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={availableStock <= 0 && product.type !== 'digital'}
                    onClick={() => { onBuyNow(product, selectedVariantId, displayPrice); onClose(); }}
                    className="flex-1 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                  >
                    {copy.buyNow}
                  </button>
                  <button
                    type="button"
                    disabled={availableStock <= 0 && product.type !== 'digital'}
                    onClick={() => onAddToCart(product, selectedVariantId, displayPrice)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    {copy.addToCart}
                  </button>
                </div>

                {seller && (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs">
                    <div>
                      <div className="flex items-center gap-1.5 font-medium text-slate-900">
                        <ShieldCheck className="h-4 w-4 text-emerald-700" />
                        <span>{seller.storeName}</span>
                      </div>
                      <p className="mt-0.5 text-slate-500">
                        {seller.city} · {copy.responseAvg} {seller.responseTimeMin} {copy.minutes}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { onChatSeller(seller.id, product.id); onClose(); }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      {copy.chatWithSeller}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-10 border-t border-slate-200 pt-6">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {locale === 'es' ? 'Reseñas verificadas' : 'Verified reviews'} ({reviews.length})
              </h3>
              {reviews.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">
                  {locale === 'es' ? 'Aún no hay reseñas aprobadas para este artículo.' : 'No approved reviews yet for this item.'}
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="py-4">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-medium text-slate-900">{rev.buyerName}</span>
                        <span>{formatDateShort(rev.createdAt, locale)}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {rev.title} · <span className="font-mono text-amber-700">{rev.rating}/5</span>
                      </p>
                      <p className="mt-1 text-sm text-slate-600">{rev.body}</p>
                      {rev.reply && (
                        <div className="mt-2.5 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                          <span className="font-semibold text-slate-900">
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
