import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Coffee,
  Layers,
  MessageSquare,
  Moon,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
  Store,
  Sun,
  Truck,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { apiFetch, setApiToken } from './lib/api';
import { formatCurrencyAmount, getProductDisplayPrice } from './lib/formatters';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { t } from './i18n/translations';
import type {
  CartItem,
  Category,
  Currency,
  ExchangeRates,
  Locale,
  Order,
  Product,
  Seller,
  ShippingMethod,
  UserPublic,
} from './types/mercado';
import { ProductVisual } from './components/ProductVisual';
import { PWAInstallButton } from './components/PWAInstallButton';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ProductModal } from './components/ProductModal';
import { CheckoutView } from './components/CheckoutView';
import { OrdersView } from './components/OrdersView';
import { TrackingView } from './components/TrackingView';
import { ChatModal } from './components/ChatModal';
import { RolePanel } from './components/RolePanel';
import { SellerOnboardingModal } from './components/SellerOnboardingModal';

type View = 'catalog' | 'sellers' | 'store' | 'track' | 'orders' | 'checkout' | 'panel';

interface CatalogProduct extends Product {
  sellerName?: string;
  sellerSlug?: string;
  sellerCity?: string;
  sellerVerified?: boolean;
  acceptsCod?: boolean;
  categoryName?: string;
}

const DEFAULT_RATES: ExchangeRates = {
  USD_CUP: 325,
  USD_EUR: 0.92,
  EUR_USD: 1.087,
  updatedAt: '2026-12-23T00:00:00Z',
};

const CACHE_KEY_PRODUCTS = 'mercado_cache_products_v1';
const CACHE_KEY_CART = 'mercado_cart_v1';
const THEME_KEY = 'mercado_theme_v1';

function categoryIcon(slug: string) {
  switch (slug) {
    case 'energia-solar':
      return Sun;
    case 'tecnologia':
      return Smartphone;
    case 'alimentos-cafe':
      return Coffee;
    case 'moda-hogar':
      return ShoppingBag;
    case 'servicios':
      return Wrench;
    default:
      return Layers;
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [view, setView] = useState<View>('catalog');
  const [locale, setLocale] = useState<Locale>('es');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [dualCurrency, setDualCurrency] = useState(true);
  const [user, setUser] = useState<UserPublic | null>(null);

  const [heroImage, setHeroImage] = useState('/src/assets/images/hero_mercado_cuba_1798024320888.jpg');
  const [categories, setCategories] = useState<Category[]>([]);
  const [rates, setRates] = useState<ExchangeRates>(DEFAULT_RATES);
  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [sellers, setSellers] = useState<Array<Seller & { productCount?: number }>>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Public Storefront view
  const [activeStore, setActiveStore] = useState<{ seller: Seller; products: Product[] } | null>(null);
  const [loadingStore, setLoadingStore] = useState(false);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeType, setActiveType] = useState<'all' | 'physical' | 'service' | 'digital'>('all');
  const [sort, setSort] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating'>('featured');
  const [codOnly, setCodOnly] = useState(false);

  // Cart (persisted locally for offline-first Cuba UX)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CACHE_KEY_CART);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [couponCode, setCouponCode] = useState('');
  const [affiliateCode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('ref') || '';
    } catch {
      return '';
    }
  });

  // Modals & transient state
  const [authOpen, setAuthOpen] = useState(false);
  const [sellerOnboardingOpen, setSellerOnboardingOpen] = useState(false);
  const [resumeSellerOnboarding, setResumeSellerOnboarding] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatConvId, setChatConvId] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState('');
  const [toast, setToast] = useState('');
  const [lastOrderBanner, setLastOrderBanner] = useState<Order | null>(null);

  const copy = t(locale);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(CACHE_KEY_CART, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const loadBootstrap = useCallback(async () => {
    try {
      const b = await apiFetch<{
        heroImage: string;
        categories: Category[];
        exchangeRates: ExchangeRates;
        shippingMethods: ShippingMethod[];
      }>('/api/v1/bootstrap');
      setHeroImage(b.heroImage);
      setCategories(b.categories);
      setRates(b.exchangeRates);
      setShippingMethods(b.shippingMethods);
    } catch {
      // offline fallback handled silently
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingCatalog(true);
    const params = new URLSearchParams({ limit: '50', sort, currency });
    if (query) params.set('q', query);
    if (activeCategory !== 'all') params.set('category', activeCategory);
    if (activeType !== 'all') params.set('type', activeType);
    if (codOnly) params.set('cod', 'true');
    try {
      const res = await apiFetch<{ items: CatalogProduct[] }>(`/api/v1/products?${params.toString()}`);
      setProducts(res.items);
      try {
        localStorage.setItem(CACHE_KEY_PRODUCTS, JSON.stringify(res.items));
      } catch {
        // ignore quota
      }
    } catch {
      try {
        const cached = localStorage.getItem(CACHE_KEY_PRODUCTS);
        if (cached) setProducts(JSON.parse(cached) as CatalogProduct[]);
      } catch {
        setProducts([]);
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [query, activeCategory, activeType, sort, codOnly, currency]);

  const loadSellers = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: Array<Seller & { productCount?: number }> }>('/api/v1/sellers');
      setSellers(res.items);
    } catch {
      // offline
    }
  }, []);

  const loadOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      return;
    }
    try {
      const res = await apiFetch<{ items: Order[] }>('/api/v1/orders');
      setOrders(res.items);
    } catch {
      // keep previous
    }
  }, [user]);

  useEffect(() => {
    loadBootstrap();
    loadSellers();
  }, [loadBootstrap, loadSellers]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openStorefront = useCallback(async (slugOrId: string) => {
    setView('store');
    setLoadingStore(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      const data = await apiFetch<{ seller: Seller; products: Product[] }>(`/api/v1/sellers/${slugOrId}`);
      setActiveStore(data);
    } catch {
      setActiveStore(null);
      setToast(locale === 'es' ? 'No se pudo cargar la tienda.' : 'Could not load store.');
    } finally {
      setLoadingStore(false);
    }
  }, [locale]);

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.qty, 0), [cart]);

  function addToCart(
    product: CatalogProduct | Product,
    variantId?: string,
    variantPrice?: number,
    variantPrices?: Partial<Record<Currency, number>>
  ) {
    const sellerObj = sellers.find((s) => s.id === product.sellerId);
    const pricesSnap = variantPrices && Object.keys(variantPrices).length > 0 ? variantPrices : product.prices;
    const price = variantPrice ?? product.price;
    const catSellerName = 'sellerName' in product ? product.sellerName : undefined;

    setCart((prev) => {
      const idx = prev.findIndex((it) => it.productId === product.id && it.variantId === variantId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1, pricesSnapshot: pricesSnap };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId,
          qty: 1,
          priceSnapshot: price,
          pricesSnapshot: pricesSnap,
          titleSnapshot: locale === 'es' ? product.title : product.titleEn,
          sellerId: product.sellerId,
          sellerName: catSellerName || sellerObj?.storeName || activeStore?.seller.storeName || 'Vendedor',
          imageUrl: product.imageUrl,
        },
      ];
    });
    setToast(locale === 'es' ? 'Agregado al carrito' : 'Added to cart');
  }

  function updateQty(productId: string, variantId: string | undefined, qty: number) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((it) => !(it.productId === productId && it.variantId === variantId)));
      return;
    }
    setCart((prev) =>
      prev.map((it) => (it.productId === productId && it.variantId === variantId ? { ...it, qty } : it))
    );
  }

  async function handleChatSeller(sellerId: string, productId?: string) {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    try {
      const res = await apiFetch<{ conversation: { id: string } }>('/api/v1/conversations', {
        method: 'POST',
        body: JSON.stringify({ sellerId, productId }),
      });
      setChatConvId(res.conversation.id);
      setChatOpen(true);
    } catch {
      setToast(locale === 'es' ? 'No se pudo abrir el chat.' : 'Could not open chat.');
    }
  }

  function handleLogout() {
    setApiToken(null);
    setUser(null);
    setOrders([]);
    setView('catalog');
  }

  const featuredProducts = useMemo(() => products.filter((p) => p.featured).slice(0, 6), [products]);

  function renderProductPrice(p: Product) {
    const resolved = getProductDisplayPrice(p, currency);
    const secondaryCur: Currency | null =
      resolved.currency !== 'CUP' && p.prices?.CUP
        ? 'CUP'
        : resolved.currency !== 'USD' && p.prices?.USD
          ? 'USD'
          : null;

    return (
      <div>
        <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
          {formatCurrencyAmount(resolved.amount, resolved.currency)}
        </div>
        {dualCurrency && secondaryCur && p.prices?.[secondaryCur] && (
          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {formatCurrencyAmount(p.prices[secondaryCur]!, secondaryCur)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Offline Banner */}
      {!isOnline && (
        <div role="status" className="bg-amber-600 text-white px-4 py-2 text-center text-xs font-medium flex items-center justify-center gap-2">
          <WifiOff className="h-3.5 w-3.5" />
          <span>{copy.offlineBanner}</span>
        </div>
      )}

      {/* Top Bar — Strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => { setView('catalog'); setLastOrderBanner(null); }}
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-blue-600" aria-hidden="true" />
            <span>{copy.brand}</span>
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav aria-label="Principal" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setView('catalog')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${view === 'catalog' ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-blue-600 decoration-2' : ''}`}
            >
              {copy.navCatalog}
            </button>
            <button
              type="button"
              onClick={() => setView('sellers')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${view === 'sellers' || view === 'store' ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-blue-600 decoration-2' : ''}`}
            >
              {copy.navSellers}
            </button>
            <button
              type="button"
              onClick={() => setView('track')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${view === 'track' ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-blue-600 decoration-2' : ''}`}
            >
              {copy.navTrack}
            </button>
            <button
              type="button"
              onClick={() => setView('orders')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${view === 'orders' ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-blue-600 decoration-2' : ''}`}
            >
              {copy.navOrders}
            </button>
            <button
              type="button"
              onClick={() => setView('panel')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${view === 'panel' ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-blue-600 decoration-2' : ''}`}
            >
              {copy.navPanel}
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums cursor-pointer"
            >
              {copy.cart} ({cartCount})
            </button>
          </div>
        </div>
      </header>

      {/* Secondary Utility Strip (locale, currency, dual view, theme toggle, PWA install, account) */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-3.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLocale('es')}
                className={`cursor-pointer ${locale === 'es' ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
              >
                ES
              </button>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`cursor-pointer ${locale === 'en' ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
              >
                EN
              </button>
            </div>
            <span aria-hidden="true" className="text-slate-200 dark:text-slate-700">|</span>
            <select
              aria-label="Moneda"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              className="bg-transparent font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="USD" className="bg-white dark:bg-slate-900">USD ($)</option>
              <option value="CUP" className="bg-white dark:bg-slate-900">CUP (₱)</option>
              <option value="EUR" className="bg-white dark:bg-slate-900">EUR (€)</option>
            </select>
            <label className="hidden sm:inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={dualCurrency}
                onChange={(e) => setDualCurrency(e.target.checked)}
                className="accent-blue-600"
              />
              <span>{copy.dualCurrency}</span>
            </label>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-amber-400" />}
              <span className="hidden sm:inline">
                {theme === 'light'
                  ? locale === 'es' ? 'Oscuro' : 'Dark'
                  : locale === 'es' ? 'Claro' : 'Light'}
              </span>
            </button>

            <PWAInstallButton locale={locale} />

            {user ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Chat</span>
                </button>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700">·</span>
                <span className="font-medium text-slate-900 dark:text-white truncate max-w-[140px]">{user.name}</span>
                <button type="button" onClick={handleLogout} className="text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer">
                  {copy.signOut}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 cursor-pointer"
              >
                {copy.signIn}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-14">
        {lastOrderBanner && view === 'orders' && (
          <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-6">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  {locale === 'es'
                    ? `Pedido ${lastOrderBanner.orderNumber} confirmado`
                    : `Order ${lastOrderBanner.orderNumber} confirmed`}
                </p>
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  {locale === 'es'
                    ? `Dividido en ${lastOrderBanner.sellerOrders.length} orden(es) de vendedor con stock reservado.`
                    : `Split into ${lastOrderBanner.sellerOrders.length} seller order(s) with stock reserved.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLastOrderBanner(null)}
                className="text-xs font-medium text-emerald-900 dark:text-emerald-200 hover:underline cursor-pointer"
              >
                {locale === 'es' ? 'Ocultar' : 'Dismiss'}
              </button>
            </div>
          </div>
        )}

        {view === 'catalog' && (
          <>
            {/* Hero Section — Editorial multi-vendor showcase */}
            <section className="border-b border-slate-200 dark:border-slate-800 bg-gradient-to-b from-white to-slate-50/70 dark:from-slate-900 dark:to-slate-950">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 md:py-14 grid lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {copy.heroKicker}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1] [text-wrap:balance]">
                    {copy.heroTitle}
                  </h1>
                  <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                    {copy.heroSubtitle}
                  </p>

                  <form
                    onSubmit={(e) => { e.preventDefault(); setQuery(searchInput.trim()); }}
                    className="flex gap-2 max-w-xl pt-1"
                  >
                    <div className="relative flex-1">
                      <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder={copy.heroSearchPlaceholder}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-600 focus:outline-none shadow-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer shadow-xs transition-colors"
                    >
                      {copy.heroSearchBtn}
                    </button>
                  </form>

                  <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 max-w-xl text-xs">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {locale === 'es' ? 'Custodia real' : 'Escrow safety'}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {locale === 'es' ? 'Pago protegido' : 'Protected pay'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Store className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {locale === 'es' ? 'Precio de tienda' : 'Store pricing'}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {locale === 'es' ? 'CUP · USD · EUR' : 'CUP · USD · EUR'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Truck className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {locale === 'es' ? 'Envío local' : 'Local delivery'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            if (user?.sellerId) {
                              setView('panel');
                            } else {
                              setSellerOnboardingOpen(true);
                            }
                          }}
                          className="text-blue-600 dark:text-blue-400 font-medium hover:underline cursor-pointer text-left"
                        >
                          {user?.sellerId ? (locale === 'es' ? 'Ir a mi tienda' : 'My store') : copy.heroSellCta}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="relative h-full min-h-[260px] lg:min-h-[390px] overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 shadow-md">
                    <img
                      src={heroImage}
                      alt="Mercado Cuba curated storefront"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Category Tiles */}
            {categories.length > 0 && (
              <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-8">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {categories.map((cat) => {
                    const Icon = categoryIcon(cat.slug);
                    const selected = activeCategory === cat.slug;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(selected ? 'all' : cat.slug)}
                        className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xs'
                        }`}
                      >
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          selected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}>
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </div>
                        <span className="text-xs font-semibold leading-tight line-clamp-2">
                          {locale === 'es' ? cat.name : cat.nameEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Featured Selection (3-col retail grid) */}
            {!query && activeCategory === 'all' && activeType === 'all' && featuredProducts.length > 0 && (
              <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-10">
                <div className="flex items-end justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">{copy.featuredTitle}</h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{featuredProducts.length} items</span>
                </div>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featuredProducts.map((p) => (
                    <article
                      key={p.id}
                      className="group flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:hover:border-slate-700"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSlug(p.slug)}
                        className="text-left cursor-pointer"
                      >
                        <ProductVisual product={p} className="aspect-[4/3]" />
                      </button>
                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate font-medium">{p.sellerName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums inline-flex items-center gap-0.5 text-slate-700 dark:text-slate-200">
                            <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                            {p.ratingAvg.toFixed(1)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedSlug(p.slug)}
                          className="mt-1.5 text-left font-display text-[15px] font-semibold text-slate-900 dark:text-white leading-snug hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer line-clamp-2"
                        >
                          {locale === 'es' ? p.title : p.titleEn}
                        </button>
                        <div className="mt-auto pt-4 flex items-end justify-between gap-2">
                          {renderProductPrice(p)}
                          <button
                            type="button"
                            onClick={() => addToCart(p)}
                            className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {copy.addToCart}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Full Catalog with Faceted Filters */}
            <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-12">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">{copy.catalogTitle}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {products.length} {copy.resultsCount}
                    {query ? ` · "${query}"` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                    {(['all', 'physical', 'service', 'digital'] as const).map((tp) => (
                      <button
                        key={tp}
                        type="button"
                        onClick={() => setActiveType(tp)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeType === tp
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {tp === 'all' ? copy.filterAll : tp === 'physical' ? copy.filterPhysical : tp === 'service' ? copy.filterService : copy.filterDigital}
                      </button>
                    ))}
                  </div>
                  <select
                    aria-label="Ordenar"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as typeof sort)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="featured">{copy.sortFeatured}</option>
                    <option value="price_asc">{copy.sortPriceAsc}</option>
                    <option value="price_desc">{copy.sortPriceDesc}</option>
                    <option value="rating">{copy.sortRating}</option>
                  </select>
                </div>
              </div>

              {/* Category segmented filter bar + COD checkbox */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      activeCategory === 'all'
                        ? 'border-slate-900 dark:border-blue-600 bg-slate-900 dark:bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {copy.allCategories}
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.slug)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        activeCategory === cat.slug
                          ? 'border-slate-900 dark:border-blue-600 bg-slate-900 dark:bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {locale === 'es' ? cat.name : cat.nameEn}
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={codOnly} onChange={(e) => setCodOnly(e.target.checked)} className="accent-blue-600" />
                  <span>{copy.filterCod}</span>
                </label>
              </div>

              {loadingCatalog ? (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="h-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="mt-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{copy.noResultsTitle}</h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{copy.noResultsBody}</p>
                  <button
                    type="button"
                    onClick={() => { setSearchInput(''); setQuery(''); setActiveCategory('all'); setActiveType('all'); setCodOnly(false); }}
                    className="mt-4 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    {copy.clearFilters}
                  </button>
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {products.map((p) => (
                    <article
                      key={p.id}
                      className="group flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:hover:border-slate-700"
                    >
                      <button type="button" onClick={() => setSelectedSlug(p.slug)} className="text-left cursor-pointer">
                        <ProductVisual product={p} className="aspect-[4/3]" />
                      </button>
                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate font-medium">{p.sellerName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{p.sellerCity}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedSlug(p.slug)}
                          className="mt-1.5 text-left font-display text-[15px] font-semibold text-slate-900 dark:text-white leading-snug hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer line-clamp-2"
                        >
                          {locale === 'es' ? p.title : p.titleEn}
                        </button>
                        <div className="mt-auto pt-4 flex items-end justify-between gap-2">
                          {renderProductPrice(p)}
                          <button
                            type="button"
                            onClick={() => addToCart(p)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white hover:bg-slate-900 hover:text-white dark:hover:bg-blue-600 hover:border-slate-900 dark:hover:border-blue-600 transition-colors cursor-pointer"
                          >
                            {copy.addToCart}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {view === 'sellers' && (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{copy.sellersTitle}</h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {locale === 'es'
                    ? `${sellers.length} tiendas verificadas en Cuba, EE.UU. y España con protección en custodia.`
                    : `${sellers.length} verified stores across Cuba, US, and Spain backed by escrow protection.`}
                </p>
              </div>
              {!user?.sellerId && (
                <button
                  type="button"
                  onClick={() => setSellerOnboardingOpen(true)}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {locale === 'es' ? 'Crear mi tienda' : 'Create my store'}
                </button>
              )}
            </div>
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sellers.map((s) => (
                <article key={s.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col hover:shadow-md dark:hover:border-slate-700 transition-all">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        {s.storeName}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{s.city} · {s.country} · {s.ratingAvg.toFixed(1)} ({s.ratingCount})</p>
                    </div>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">{s.productCount ?? 0} items</span>
                  </div>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed flex-1">{s.description}</p>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-500 dark:text-slate-400">{copy.responseAvg} {s.responseTimeMin} {copy.minutes}</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openStorefront(s.slug)}
                        className="font-semibold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      >
                        {copy.viewStore}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChatSeller(s.id)}
                        className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Chat
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* PUBLIC STOREFRONT VIEW */}
        {view === 'store' && (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
            <button
              type="button"
              onClick={() => setView('sellers')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              {locale === 'es' ? 'Volver a tiendas' : 'Back to stores'}
            </button>

            {loadingStore || !activeStore ? (
              <div className="mt-6 h-48 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            ) : (
              <div className="mt-5 space-y-8">
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 md:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="max-w-2xl">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                          {activeStore.seller.storeName}
                        </h1>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {activeStore.seller.city}, {activeStore.seller.country} · ★ {activeStore.seller.ratingAvg.toFixed(1)} ({activeStore.seller.ratingCount}) · {copy.responseAvg} {activeStore.seller.responseTimeMin} {copy.minutes}
                      </p>
                      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {activeStore.seller.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {user?.sellerId === activeStore.seller.id && (
                        <button
                          type="button"
                          onClick={() => setView('panel')}
                          className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                        >
                          {locale === 'es' ? 'Administrar productos' : 'Manage inventory'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleChatSeller(activeStore.seller.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        {copy.chatWithSeller}
                      </button>
                    </div>
                  </div>
                  <div className="mt-6 grid sm:grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs text-slate-600 dark:text-slate-400">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">{locale === 'es' ? 'Envíos: ' : 'Shipping: '}</span>
                      {activeStore.seller.shippingPolicy}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">{locale === 'es' ? 'Devoluciones: ' : 'Returns: '}</span>
                      {activeStore.seller.returnsPolicy}
                    </div>
                  </div>
                </div>

                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {locale === 'es' ? 'Catálogo de la tienda' : 'Store catalog'} ({activeStore.products.length})
                  </h2>
                  {activeStore.products.length === 0 ? (
                    <p className="mt-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      {locale === 'es' ? 'Esta tienda aún no tiene productos activos.' : 'This store has no active listings yet.'}
                    </p>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {activeStore.products.map((p) => (
                        <article
                          key={p.id}
                          className="group flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md dark:hover:border-slate-700"
                        >
                          <button type="button" onClick={() => setSelectedSlug(p.slug)} className="text-left cursor-pointer">
                            <ProductVisual product={p} className="aspect-[4/3]" />
                          </button>
                          <div className="flex flex-1 flex-col p-4">
                            <button
                              type="button"
                              onClick={() => setSelectedSlug(p.slug)}
                              className="text-left font-display text-[15px] font-semibold text-slate-900 dark:text-white leading-snug hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer line-clamp-2"
                            >
                              {locale === 'es' ? p.title : p.titleEn}
                            </button>
                            <div className="mt-auto pt-4 flex items-end justify-between gap-2">
                              {renderProductPrice(p)}
                              <button
                                type="button"
                                onClick={() => addToCart(p)}
                                className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
                              >
                                {copy.addToCart}
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {view === 'track' && <TrackingView initialCode={trackCode} locale={locale} />}

        {view === 'orders' && (
          <OrdersView
            orders={orders}
            user={user}
            locale={locale}
            currency={currency}
            rates={rates}
            onRefresh={loadOrders}
            onTrackCode={(c) => { setTrackCode(c); setView('track'); }}
            onRequireAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'checkout' && (
          <CheckoutView
            items={cart}
            shippingMethods={shippingMethods}
            couponCode={couponCode}
            affiliateCode={affiliateCode}
            locale={locale}
            currency={currency}
            dualCurrency={dualCurrency}
            rates={rates}
            user={user}
            onRequireAuth={() => setAuthOpen(true)}
            onBack={() => setView('catalog')}
            onOrderCreated={(order) => {
              setCart([]);
              setCouponCode('');
              setLastOrderBanner(order);
              setOrders((prev) => [order, ...prev]);
              setView('orders');
              loadProducts();
            }}
          />
        )}

        {view === 'panel' && (
          <RolePanel
            user={user}
            categories={categories}
            locale={locale}
            currency={currency}
            rates={rates}
            onRequireAuth={() => setAuthOpen(true)}
            onOpenSellerOnboarding={() => setSellerOnboardingOpen(true)}
            onViewProduct={(slug) => setSelectedSlug(slug)}
            onRatesUpdated={setRates}
            onCatalogChanged={() => { loadProducts(); loadSellers(); }}
          />
        )}
      </main>

      {/* Mobile Bottom Nav Bar */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center text-[10px] font-medium"
      >
        {(
          [
            ['catalog', copy.navCatalog],
            ['sellers', copy.navSellers],
            ['track', copy.navTrack],
            ['orders', copy.navOrders],
            ['panel', copy.navPanel],
          ] as Array<[View, string]>
        ).map(([target, label]) => (
          <button
            key={target}
            type="button"
            onClick={() => setView(target)}
            className={`h-full flex items-center justify-center cursor-pointer ${view === target ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-600 dark:text-slate-400'}`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hidden md:block">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-slate-900 dark:text-white">Mercado</span>
            <span aria-hidden="true">·</span>
            <span>{locale === 'es' ? 'Cuba · Estados Unidos · España' : 'Cuba · United States · Spain'}</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setView('track')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">{copy.navTrack}</button>
            <button type="button" onClick={() => setView('sellers')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">{copy.navSellers}</button>
            <button type="button" onClick={() => setView('panel')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">{copy.navPanel}</button>
          </div>
        </div>
      </footer>

      {/* Toast Feedback */}
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-16 md:bottom-6 right-6 z-50 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Overlays */}
      <AuthModal
        open={authOpen}
        locale={locale}
        onClose={() => { setAuthOpen(false); setResumeSellerOnboarding(false); }}
        onSuccess={(u) => {
          setUser(u);
          setToast(`${locale === 'es' ? 'Hola,' : 'Welcome,'} ${u.name}`);
          if (resumeSellerOnboarding) {
            setResumeSellerOnboarding(false);
            if (!u.sellerId) setSellerOnboardingOpen(true);
            else setView('panel');
          }
        }}
      />

      <SellerOnboardingModal
        open={sellerOnboardingOpen}
        locale={locale}
        user={user}
        onRequireAuth={() => {
          setResumeSellerOnboarding(true);
          setSellerOnboardingOpen(false);
          setAuthOpen(true);
        }}
        onClose={() => setSellerOnboardingOpen(false)}
        onCreated={({ seller, user: updatedUser }) => {
          setUser(updatedUser);
          loadSellers();
          setView('panel');
          setToast(
            locale === 'es'
              ? `Tienda "${seller.storeName}" creada y activa`
              : `Store "${seller.storeName}" is now live`
          );
        }}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        locale={locale}
        currency={currency}
        dualCurrency={dualCurrency}
        rates={rates}
        couponCode={couponCode}
        onCouponChange={setCouponCode}
        onUpdateQty={updateQty}
        onRemove={(pid, vid) => updateQty(pid, vid, 0)}
        onClose={() => setCartOpen(false)}
        onCheckout={() => { setCartOpen(false); setView('checkout'); }}
      />

      <ProductModal
        productSlug={selectedSlug}
        locale={locale}
        currency={currency}
        dualCurrency={dualCurrency}
        rates={rates}
        onClose={() => setSelectedSlug(null)}
        onAddToCart={(p, vid, vprice, vprices) => addToCart(p, vid, vprice, vprices)}
        onBuyNow={(p, vid, vprice, vprices) => { addToCart(p, vid, vprice, vprices); setView('checkout'); }}
        onChatSeller={(sid, pid) => handleChatSeller(sid, pid)}
        onViewStore={(slug) => openStorefront(slug)}
      />

      <ChatModal
        open={chatOpen}
        initialConversationId={chatConvId}
        user={user}
        locale={locale}
        onClose={() => setChatOpen(false)}
      />
    </div>
  );
}
