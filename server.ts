import express, { type Request, type Response, type NextFunction } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { createInitialStore, DEMO_ROLE_USERS, HERO_IMAGE, type StoredUser } from './src/server/seedData.ts';
import {
  checkApiRateLimit,
  checkLoginRateLimit,
  clearFailedLogins,
  filterChatMessage,
  hashPassword,
  recordFailedLogin,
  sanitizeText,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './src/server/security.ts';
import type { Order, Payment, Role, SellerOrder, UserPublic } from './src/types/mercado.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const store = createInitialStore();
let adminClaimed = false;

function matchesEnvAdminPasscode(input: string, envPasscode: string): boolean {
  const a = createHash('sha256').update(input).digest();
  const b = createHash('sha256').update(envPasscode).digest();
  return timingSafeEqual(a, b);
}

function publicUser(u: StoredUser): UserPublic {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    locale: u.locale,
    country: u.country,
    currency: u.currency,
    roles: u.roles,
    status: u.status,
    twoFactorEnabled: u.twoFactorEnabled,
    sellerId: u.sellerId,
    affiliateCode: u.affiliateCode,
    createdAt: u.createdAt,
  };
}

function sendError(res: Response, status: number, code: string, message: string, details?: unknown) {
  return res.status(status).json({ code, message, details });
}

function addAudit(actor: UserPublic | null, action: string, entity: string, entityId: string, meta: Record<string, unknown> = {}) {
  store.auditLogs.unshift({
    id: `al-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actorId: actor?.id || 'system',
    actorName: actor?.name || 'Sistema',
    action,
    entity,
    entityId,
    meta,
    createdAt: new Date().toISOString(),
  });
}

function addNotification(userId: string, type: string, title: string, body: string, channel: 'in_app' | 'email' | 'sms' | 'whatsapp' = 'in_app') {
  store.notifications.unshift({
    id: `n-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    type,
    title,
    body,
    channel,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

interface AuthedRequest extends Request {
  user?: UserPublic;
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    const payload = verifySessionToken(token);
    if (payload) {
      const found = store.users.find((u) => u.id === payload.sub && u.status === 'active');
      if (found) req.user = publicUser(found);
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Debes iniciar sesión para continuar.');
  }
  return next();
}

function requireRole(roles: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) return sendError(res, 401, 'UNAUTHORIZED', 'Debes iniciar sesión para continuar.');
    if (!req.user.roles.some((r) => roles.includes(r))) {
      return sendError(res, 403, 'FORBIDDEN', 'No tienes permisos para realizar esta acción.');
    }
    return next();
  };
}

app.use('/api/v1', (req, res, next) => {
  const ip = req.ip || 'local';
  if (!checkApiRateLimit(ip, 180, 60_000)) {
    return sendError(res, 429, 'RATE_LIMITED', 'Demasiadas solicitudes. Espera un momento.');
  }
  return attachUser(req as AuthedRequest, res, next);
});

// ---------- BOOTSTRAP / PUBLIC CONFIG ----------
app.get('/api/v1/bootstrap', (_req, res) => {
  return res.json({
    heroImage: HERO_IMAGE,
    categories: store.categories,
    countries: store.countryConfigs,
    exchangeRates: store.exchangeRates,
    shippingMethods: store.shippingMethods.filter((m) => m.isActive),
  });
});

// ---------- AUTH ----------
const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(120),
  password: z.string().min(8).max(120),
  country: z.enum(['CU', 'US', 'ES']).default('CU'),
});

app.post('/api/v1/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Revisa los datos del registro.', parsed.error.flatten());
  const email = parsed.data.email.toLowerCase();
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    return sendError(res, 409, 'EMAIL_EXISTS', 'Ya existe una cuenta con ese correo.');
  }
  const user: StoredUser = {
    id: `u-${Date.now()}`,
    email,
    name: sanitizeText(parsed.data.name),
    locale: parsed.data.country === 'US' ? 'en' : 'es',
    country: parsed.data.country,
    currency: parsed.data.country === 'ES' ? 'EUR' : 'USD',
    roles: ['buyer'],
    status: 'active',
    twoFactorEnabled: false,
    passwordHash: hashPassword(parsed.data.password),
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  const pub = publicUser(user);
  const token = signSessionToken(pub.id, pub.roles);
  addAudit(pub, 'auth.register', 'user', pub.id, { country: pub.country });
  return res.status(201).json({ token, user: pub });
});

const loginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(120),
});

app.post('/api/v1/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Correo o contraseña inválidos.');
  const email = parsed.data.email.toLowerCase();
  const limitKey = `${req.ip || 'local'}:${email}`;
  const limit = checkLoginRateLimit(limitKey);
  if (!limit.allowed) {
    addAudit(null, 'auth.rate_limited', 'user', email, { attempts: limit.count });
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    return sendError(res, 429, 'RATE_LIMITED', `Demasiados intentos fallidos. Intenta de nuevo en ${limit.retryAfterSec}s.`);
  }
  const user = store.users.find((u) => u.email.toLowerCase() === email);
  const envAdminPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  const isEnvAdminMatch = Boolean(
    user &&
      user.id === 'u-admin' &&
      envAdminPass &&
      matchesEnvAdminPasscode(parsed.data.password, envAdminPass)
  );
  if (!user || (!isEnvAdminMatch && !verifyPassword(parsed.data.password, user.passwordHash))) {
    const count = recordFailedLogin(limitKey);
    addAudit(null, 'auth.login_failed', 'user', email, { count });
    return sendError(res, 401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
  }
  if (user.status === 'suspended') {
    return sendError(res, 403, 'USER_SUSPENDED', 'Esta cuenta está suspendida.');
  }
  clearFailedLogins(limitKey);
  const pub = publicUser(user);
  const token = signSessionToken(pub.id, pub.roles);
  addAudit(pub, 'auth.login', 'user', pub.id);
  return res.json({ token, user: pub });
});

app.get('/api/v1/auth/admin-status', (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim());
  return res.json({
    adminEmail: 'admin@mercado.cu',
    claimed: adminClaimed,
    envConfigured,
    demoAuthEnabled: process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEMO_AUTH === 'true',
  });
});

const adminClaimSchema = z.object({
  password: z.string().min(8).max(120),
});

app.post('/api/v1/auth/admin-claim', (req, res) => {
  if (process.env.ADMIN_INITIAL_PASSWORD?.trim()) {
    return sendError(res, 409, 'ADMIN_ENV_CONFIGURED', 'La contraseña de administrador ya está configurada en las variables del servidor.');
  }
  if (adminClaimed) {
    return sendError(res, 409, 'ADMIN_ALREADY_CLAIMED', 'La cuenta de administrador ya fue activada. Inicia sesión con tu contraseña.');
  }
  const parsed = adminClaimSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'La contraseña de administrador debe tener al menos 8 caracteres.');
  }
  const admin = store.users.find((u) => u.id === 'u-admin');
  if (!admin) return sendError(res, 404, 'NOT_FOUND', 'Cuenta de administrador no encontrada.');

  admin.passwordHash = hashPassword(parsed.data.password);
  adminClaimed = true;
  const pub = publicUser(admin);
  const token = signSessionToken(pub.id, pub.roles);
  addAudit(pub, 'auth.admin_claimed', 'user', pub.id);
  return res.status(201).json({ token, user: pub });
});

// Sandbox quick role switch (non-production preview convenience)
const demoRoleSchema = z.object({
  role: z.enum(['buyer', 'seller', 'courier', 'support', 'moderator', 'admin', 'affiliate']),
});

app.post('/api/v1/auth/demo', (req, res) => {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_AUTH !== 'true') {
    return sendError(res, 403, 'FORBIDDEN', 'Acceso rápido deshabilitado en producción.');
  }
  const parsed = demoRoleSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Rol inválido.');
  const targetId = DEMO_ROLE_USERS[parsed.data.role];
  const found = store.users.find((u) => u.id === targetId);
  if (!found) return sendError(res, 404, 'NOT_FOUND', 'Usuario demo no encontrado.');
  const pub = publicUser(found);
  const token = signSessionToken(pub.id, pub.roles);
  return res.json({ token, user: pub });
});

app.post('/api/v1/auth/logout', (_req, res) => {
  return res.json({ ok: true });
});

app.get('/api/v1/me', requireAuth, (req: AuthedRequest, res) => {
  return res.json({ user: req.user });
});

// ---------- CATALOG ----------
app.get('/api/v1/categories', (_req, res) => {
  return res.json({ items: store.categories });
});

app.get('/api/v1/products', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const type = String(req.query.type || '').trim();
  const verifiedOnly = req.query.verified === 'true';
  const codOnly = req.query.cod === 'true';
  const sort = String(req.query.sort || 'featured');
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 18)));

  let list = store.products.filter((p) => p.status === 'active');

  if (q) {
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.titleEn.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }
  if (category && category !== 'all') {
    const cat = store.categories.find((c) => c.slug === category || c.id === category);
    if (cat) list = list.filter((p) => p.categoryId === cat.id);
  }
  if (type && ['physical', 'service', 'digital'].includes(type)) {
    list = list.filter((p) => p.type === type);
  }
  if (maxPrice && !Number.isNaN(maxPrice)) {
    list = list.filter((p) => p.price <= maxPrice);
  }
  if (verifiedOnly || codOnly) {
    list = list.filter((p) => {
      const s = store.sellers.find((sel) => sel.id === p.sellerId);
      if (!s) return false;
      if (verifiedOnly && !s.verified) return false;
      if (codOnly && !s.acceptsCod) return false;
      return true;
    });
  }

  const reqCurrency = (['USD', 'CUP', 'EUR'].includes(String(req.query.currency)) ? String(req.query.currency) : 'USD') as 'USD' | 'CUP' | 'EUR';
  const sortPriceFor = (p: (typeof list)[0]) => p.prices?.[reqCurrency] ?? p.price;

  switch (sort) {
    case 'price_asc':
      list.sort((a, b) => sortPriceFor(a) - sortPriceFor(b));
      break;
    case 'price_desc':
      list.sort((a, b) => sortPriceFor(b) - sortPriceFor(a));
      break;
    case 'rating':
      list.sort((a, b) => b.ratingAvg - a.ratingAvg);
      break;
    default:
      list.sort((a, b) => Number(b.featured) - Number(a.featured) || b.ratingCount - a.ratingCount);
  }

  const total = list.length;
  const start = (page - 1) * limit;
  const items = list.slice(start, start + limit).map((p) => {
    const seller = store.sellers.find((s) => s.id === p.sellerId);
    const cat = store.categories.find((c) => c.id === p.categoryId);
    return {
      ...p,
      sellerName: seller?.storeName || 'Vendedor',
      sellerSlug: seller?.slug || '',
      sellerCity: seller?.city || 'La Habana',
      sellerVerified: seller?.verified ?? false,
      acceptsCod: seller?.acceptsCod ?? false,
      categoryName: cat?.name || '',
      categorySlug: cat?.slug || '',
    };
  });

  const facets = {
    categories: store.categories.map((c) => ({
      slug: c.slug,
      name: c.name,
      nameEn: c.nameEn,
      count: store.products.filter((p) => p.status === 'active' && p.categoryId === c.id).length,
    })),
    types: ['physical', 'service', 'digital'].map((t) => ({
      type: t,
      count: store.products.filter((p) => p.status === 'active' && p.type === t).length,
    })),
  };

  return res.json({ items, total, page, limit, facets });
});

app.get('/api/v1/products/:slug', (req, res) => {
  const product = store.products.find((p) => p.slug === req.params.slug || p.id === req.params.slug);
  if (!product) return sendError(res, 404, 'NOT_FOUND', 'Producto no encontrado.');
  const seller = store.sellers.find((s) => s.id === product.sellerId);
  const category = store.categories.find((c) => c.id === product.categoryId);
  const reviews = store.reviews.filter((r) => r.productId === product.id && r.status === 'approved');
  return res.json({ product, seller, category, reviews });
});

app.get('/api/v1/sellers', (_req, res) => {
  const list = store.sellers.map((s) => ({
    ...s,
    productCount: store.products.filter((p) => p.sellerId === s.id && p.status === 'active').length,
  }));
  return res.json({ items: list });
});

app.get('/api/v1/sellers/:slug', (req, res) => {
  const seller = store.sellers.find((s) => s.slug === req.params.slug || s.id === req.params.slug);
  if (!seller) return sendError(res, 404, 'NOT_FOUND', 'Tienda no encontrada.');
  const products = store.products.filter((p) => p.sellerId === seller.id && p.status === 'active');
  return res.json({ seller, products });
});

// ---------- CHECKOUT QUOTE & ORDER CREATION ----------
const checkoutItemSchema = z.object({
  productId: z.string(),
  variantId: z.string().optional(),
  qty: z.number().int().min(1).max(50),
});

const quoteSchema = z.object({
  items: z.array(checkoutItemSchema).min(1),
  currency: z.enum(['USD', 'CUP', 'EUR']).default('USD'),
  couponCode: z.string().max(32).optional(),
  shippingMethodId: z.string().optional(),
});

function resolveExplicitPrice(
  prices: Partial<Record<'USD' | 'CUP' | 'EUR', number>> | undefined,
  fallback: number,
  currency: 'USD' | 'CUP' | 'EUR',
  fallbackCurrency: 'USD' | 'CUP' | 'EUR' = 'USD'
): number {
  if (prices && typeof prices[currency] === 'number' && prices[currency]! > 0) {
    return prices[currency]!;
  }
  // If seller only defined another currency, normalize via fallbackCurrency first so CUP isn't treated as USD
  const inUsd =
    fallbackCurrency === 'USD'
      ? fallback
      : fallbackCurrency === 'CUP'
        ? fallback / store.exchangeRates.USD_CUP
        : fallback * store.exchangeRates.EUR_USD;
  if (currency === 'CUP') return Math.round(inUsd * store.exchangeRates.USD_CUP);
  if (currency === 'EUR') return Number((inUsd * store.exchangeRates.USD_EUR).toFixed(2));
  return Number(inUsd.toFixed(2));
}

function computeMultiVendorQuote(
  items: z.infer<typeof checkoutItemSchema>[],
  shippingMethodId?: string,
  couponCode?: string,
  currency: 'USD' | 'CUP' | 'EUR' = 'USD'
) {
  const method = store.shippingMethods.find((m) => m.id === shippingMethodId) || store.shippingMethods[0];
  const groups = new Map<string, { sellerId: string; sellerName: string; commissionRate: number; items: Array<{ product: typeof store.products[0]; variantId?: string; qty: number; unitPrice: number; total: number }>; subtotal: number }>();

  let subtotal = 0;
  for (const item of items) {
    const product = store.products.find((p) => p.id === item.productId && p.status === 'active');
    if (!product) throw new Error(`Producto no disponible: ${item.productId}`);
    if (product.type !== 'digital' && product.stock < item.qty) {
      throw new Error(`Stock insuficiente para "${product.title}" (disponibles: ${product.stock}).`);
    }
    const variant = item.variantId ? product.variants.find((v) => v.id === item.variantId) : undefined;
    const unitPrice = resolveExplicitPrice(
      variant?.prices ?? product.prices,
      variant ? variant.price : product.price,
      currency,
      product.currency
    );
    const lineTotal = Number((unitPrice * item.qty).toFixed(2));
    subtotal += lineTotal;

    const seller = store.sellers.find((s) => s.id === product.sellerId)!;
    const cat = store.categories.find((c) => c.id === product.categoryId);
    const baseRate = cat ? cat.commissionRate : seller.commissionRate;
    const effectiveRate = Math.max(0.04, Number((baseRate - (seller.planCode === 'pro' ? 0.02 : 0)).toFixed(4)));

    if (!groups.has(seller.id)) {
      groups.set(seller.id, { sellerId: seller.id, sellerName: seller.storeName, commissionRate: effectiveRate, items: [], subtotal: 0 });
    }
    const g = groups.get(seller.id)!;
    g.items.push({ product, variantId: variant?.id, qty: item.qty, unitPrice, total: lineTotal });
    g.subtotal = Number((g.subtotal + lineTotal).toFixed(2));
  }

  const baseShipPrice = method ? resolveExplicitPrice(undefined, method.price, currency) : 0;
  let shippingTotal = baseShipPrice * groups.size;
  const allDigital = Array.from(groups.values()).every((g) => g.items.every((it) => it.product.type === 'digital'));
  if (allDigital) shippingTotal = 0;

  let discountTotal = 0;
  let appliedCoupon: string | undefined;
  if (couponCode?.trim()) {
    const code = couponCode.trim().toUpperCase();
    const coupon = store.coupons.find((c) => c.code === code && c.isActive && c.usedCount < c.maxUses);
    const minReq = resolveExplicitPrice(undefined, coupon?.minOrder || 0, currency);
    if (coupon && subtotal >= minReq) {
      appliedCoupon = coupon.code;
      if (coupon.type === 'percentage') discountTotal = Number(((subtotal * coupon.value) / 100).toFixed(2));
      if (coupon.type === 'fixed') discountTotal = Math.min(subtotal, resolveExplicitPrice(undefined, coupon.value, currency));
      if (coupon.type === 'free_shipping') shippingTotal = 0;
    }
  }

  const total = Number(Math.max(0, subtotal + shippingTotal - discountTotal).toFixed(2));
  return { groups: Array.from(groups.values()), subtotal: Number(subtotal.toFixed(2)), shippingTotal: Number(shippingTotal.toFixed(2)), discountTotal, total, appliedCoupon, shippingMethod: method, currency };
}

app.post('/api/v1/checkout/quote', (req, res) => {
  const parsed = quoteSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Carrito inválido.', parsed.error.flatten());
  try {
    const q = computeMultiVendorQuote(parsed.data.items, parsed.data.shippingMethodId, parsed.data.couponCode, parsed.data.currency);
    return res.json({
      subtotal: q.subtotal,
      shippingTotal: q.shippingTotal,
      discountTotal: q.discountTotal,
      total: q.total,
      currency: q.currency,
      appliedCoupon: q.appliedCoupon,
      sellerCount: q.groups.length,
      shippingMethod: q.shippingMethod,
    });
  } catch (err) {
    return sendError(res, 409, 'STOCK_OR_ITEM_ERROR', err instanceof Error ? err.message : 'Error al cotizar.');
  }
});

const createOrderSchema = z.object({
  items: z.array(checkoutItemSchema).min(1),
  currency: z.enum(['USD', 'CUP', 'EUR']).default('USD'),
  shippingMethodId: z.string(),
  paymentMethod: z.enum(['stripe', 'paypal', 'manual_transfer', 'zelle', 'cod']),
  couponCode: z.string().optional(),
  affiliateCode: z.string().optional(),
  receiptReference: z.string().max(80).optional(),
  receiptNote: z.string().max(300).optional(),
  notes: z.string().max(300).optional(),
  address: z.object({
    label: z.string().min(1).max(60),
    recipient: z.string().min(2).max(80),
    line1: z.string().min(4).max(160),
    city: z.string().min(2).max(80),
    country: z.string().min(2).max(4),
    phone: z.string().min(6).max(30),
  }),
});

app.post('/api/v1/checkout/orders', requireAuth, (req: AuthedRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Verifica los datos del pedido.', parsed.error.flatten());
  const data = parsed.data;
  try {
    const q = computeMultiVendorQuote(data.items, data.shippingMethodId, data.couponCode, data.currency);
    // Atomic stock reservation
    for (const g of q.groups) {
      for (const it of g.items) {
        if (it.product.type !== 'digital') it.product.stock -= it.qty;
      }
    }
    if (q.appliedCoupon) {
      const cp = store.coupons.find((c) => c.code === q.appliedCoupon);
      if (cp) cp.usedCount += 1;
    }

    const orderId = `o-${Date.now()}`;
    const orderNumber = `MRC-2026-${Math.floor(1100 + Math.random() * 8800)}`;
    const now = new Date().toISOString();
    const isManual = data.paymentMethod === 'manual_transfer' || data.paymentMethod === 'zelle';
    const isCod = data.paymentMethod === 'cod';
    const paymentStatus: Payment['status'] = isManual ? 'pending_review' : isCod ? 'pending_cod' : 'confirmed';
    const orderStatus: Order['status'] = isManual ? 'pending_review' : 'processing';

    const sellerOrders: SellerOrder[] = q.groups.map((g, idx) => {
      const soId = `so-${Date.now()}-${idx}`;
      const shareShip = q.groups.length > 0 ? Number((q.shippingTotal / q.groups.length).toFixed(2)) : 0;
      const commAmount = Number((g.subtotal * g.commissionRate).toFixed(2));
      const trk = `TRK-CU-${Math.floor(10000 + Math.random() * 89999)}`;
      return {
        id: soId,
        orderId,
        orderNumber,
        sellerId: g.sellerId,
        sellerName: g.sellerName,
        status: isManual ? 'pending' : 'preparing',
        subtotal: g.subtotal,
        shippingTotal: shareShip,
        commissionRate: g.commissionRate,
        commissionAmount: commAmount,
        payoutAmount: Number((g.subtotal - commAmount).toFixed(2)),
        currency: data.currency,
        escrowStatus: 'held',
        escrowReleaseAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
        items: g.items.map((it, j) => ({
          id: `oi-${Date.now()}-${idx}-${j}`,
          productId: it.product.id,
          variantId: it.variantId,
          titleSnapshot: it.product.title,
          priceSnapshot: it.unitPrice,
          qty: it.qty,
          total: it.total,
        })),
        shipment: {
          id: `sh-${Date.now()}-${idx}`,
          sellerOrderId: soId,
          carrier: q.shippingMethod?.name || 'Mercado Express',
          trackingCode: trk,
          courierId: 'u-courier',
          courierName: 'Yoel Martí',
          status: isManual ? 'pending' : 'assigned',
          updatedAt: now,
          events: [{ status: isManual ? 'pending' : 'assigned', note: isManual ? 'Esperando validación de comprobante' : 'Asignado a mensajero local', at: now }],
        },
      };
    });

    const order: Order = {
      id: orderId,
      orderNumber,
      buyerId: req.user!.id,
      buyerName: req.user!.name,
      status: orderStatus,
      subtotal: q.subtotal,
      shippingTotal: q.shippingTotal,
      taxTotal: 0,
      discountTotal: q.discountTotal,
      total: q.total,
      currency: data.currency,
      shippingAddress: { ...data.address },
      paymentMethod: data.paymentMethod,
      paymentStatus,
      couponCode: q.appliedCoupon,
      affiliateCode: data.affiliateCode,
      notes: data.notes ? sanitizeText(data.notes) : undefined,
      sellerOrders,
      createdAt: now,
      updatedAt: now,
    };

    const payment: Payment = {
      id: `pay-${Date.now()}`,
      orderId,
      orderNumber,
      buyerName: req.user!.name,
      method: data.paymentMethod,
      provider: isManual ? 'manual' : isCod ? 'cod' : data.paymentMethod,
      providerRef: data.receiptReference ? sanitizeText(data.receiptReference) : `REF-${Math.floor(100000 + Math.random() * 899999)}`,
      amount: q.total,
      currency: data.currency,
      status: paymentStatus,
      receiptReference: data.receiptReference ? sanitizeText(data.receiptReference) : undefined,
      receiptNote: data.receiptNote ? sanitizeText(data.receiptNote) : undefined,
      confirmedAt: paymentStatus === 'confirmed' ? now : undefined,
      confirmedBy: paymentStatus === 'confirmed' ? 'Pasarela Verificada' : undefined,
      createdAt: now,
    };

    store.orders.unshift(order);
    store.payments.unshift(payment);

    // Affiliate referral attribution
    if (data.affiliateCode) {
      const aff = store.affiliateStats[data.affiliateCode.toUpperCase()];
      if (aff) {
        const comm = Number((q.subtotal * aff.commissionRate).toFixed(2));
        aff.conversions += 1;
        aff.totalEarned = Number((aff.totalEarned + comm).toFixed(2));
        aff.pendingBalance = Number((aff.pendingBalance + comm).toFixed(2));
        aff.referrals.unshift({ id: `ar-${Date.now()}`, orderNumber, amount: q.subtotal, commission: comm, status: 'pending', at: now });
      }
    }

    addAudit(req.user!, 'order.created', 'order', orderId, { orderNumber, sellerOrders: sellerOrders.length, paymentMethod: data.paymentMethod, total: q.total });
    addNotification(req.user!.id, 'order_created', `Pedido ${orderNumber} creado`, isManual ? 'Tu comprobante está en revisión por soporte.' : 'Los vendedores están preparando tu envío.');
    if (isManual) {
      addNotification('u-support', 'manual_payment', `Nuevo comprobante ${orderNumber}`, `Monto $${q.total.toFixed(2)} USD (${data.paymentMethod}).`);
    }

    return res.status(201).json({ order, payment });
  } catch (err) {
    return sendError(res, 409, 'CHECKOUT_ERROR', err instanceof Error ? err.message : 'Error al procesar la compra.');
  }
});

// ---------- ORDERS ----------
app.get('/api/v1/orders', requireAuth, (req: AuthedRequest, res) => {
  const isStaff = req.user!.roles.some((r) => ['admin', 'support', 'moderator'].includes(r));
  const list = isStaff ? store.orders : store.orders.filter((o) => o.buyerId === req.user!.id);
  return res.json({ items: list });
});

app.post('/api/v1/orders/:id/confirm-delivery', requireAuth, (req: AuthedRequest, res) => {
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) return sendError(res, 404, 'NOT_FOUND', 'Pedido no encontrado.');
  if (order.buyerId !== req.user!.id && !req.user!.roles.includes('admin')) {
    return sendError(res, 403, 'FORBIDDEN', 'Solo el comprador puede confirmar la entrega.');
  }
  order.status = 'completed';
  order.paymentStatus = 'confirmed';
  order.updatedAt = new Date().toISOString();
  order.sellerOrders.forEach((so) => {
    so.status = 'delivered';
    so.escrowStatus = 'released';
    so.shipment.status = 'delivered';
    so.shipment.deliveredAt = order.updatedAt;
    so.shipment.events.push({ status: 'delivered', note: 'Entrega confirmada por el comprador — fondos liberados', at: order.updatedAt });
  });
  addAudit(req.user!, 'order.delivery_confirmed', 'order', order.id, { escrow: 'released' });
  return res.json({ order });
});

// ---------- PUBLIC TRACKING ----------
app.get('/api/v1/track/:code', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  for (const order of store.orders) {
    for (const so of order.sellerOrders) {
      if (so.shipment.trackingCode.toUpperCase() === code) {
        return res.json({
          trackingCode: so.shipment.trackingCode,
          orderNumber: order.orderNumber,
          sellerName: so.sellerName,
          carrier: so.shipment.carrier,
          courierName: so.shipment.courierName || 'Por asignar',
          status: so.shipment.status,
          city: order.shippingAddress.city,
          events: so.shipment.events,
        });
      }
    }
  }
  return sendError(res, 404, 'TRACKING_NOT_FOUND', 'No encontramos un envío con ese código.');
});

// ---------- COURIER ----------
app.get('/api/v1/courier/assignments', requireRole(['courier', 'admin']), (_req, res) => {
  const assignments = store.orders.flatMap((o) =>
    o.sellerOrders.map((so) => ({
      orderNumber: o.orderNumber,
      buyerName: o.buyerName,
      address: `${o.shippingAddress.line1}, ${o.shippingAddress.city}`,
      phone: o.shippingAddress.phone,
      sellerName: so.sellerName,
      sellerOrderId: so.id,
      shipment: so.shipment,
      codAmount: o.paymentMethod === 'cod' && o.paymentStatus === 'pending_cod' ? o.total : 0,
    }))
  );
  return res.json({ items: assignments });
});

app.patch('/api/v1/shipments/:id/status', requireRole(['courier', 'admin', 'support']), (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['assigned', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'failed']),
    note: z.string().max(180).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Estado inválido.');
  for (const order of store.orders) {
    for (const so of order.sellerOrders) {
      if (so.shipment.id === req.params.id) {
        const now = new Date().toISOString();
        so.shipment.status = parsed.data.status;
        so.shipment.updatedAt = now;
        so.shipment.events.push({ status: parsed.data.status, note: sanitizeText(parsed.data.note || `Actualizado a ${parsed.data.status}`), at: now });
        if (parsed.data.status === 'delivered') {
          so.status = 'delivered';
          so.shipment.deliveredAt = now;
          order.status = 'delivered';
          if (order.paymentMethod === 'cod') order.paymentStatus = 'confirmed';
        } else if (parsed.data.status === 'in_transit' || parsed.data.status === 'out_for_delivery') {
          so.status = 'shipped';
          order.status = 'shipped';
        }
        addAudit(req.user!, 'shipment.status_updated', 'shipment', so.shipment.id, { status: parsed.data.status });
        return res.json({ shipment: so.shipment });
      }
    }
  }
  return sendError(res, 404, 'NOT_FOUND', 'Envío no encontrado.');
});

// ---------- MANUAL PAYMENTS (SUPPORT / ADMIN) ----------
app.get('/api/v1/admin/payments/manual', requireRole(['support', 'admin']), (_req, res) => {
  const items = store.payments.filter((p) => p.method === 'manual_transfer' || p.method === 'zelle' || p.method === 'cod');
  return res.json({ items });
});

app.post('/api/v1/payments/manual/:id/confirm', requireRole(['support', 'admin']), (req: AuthedRequest, res) => {
  const note = sanitizeText(String(req.body?.note || 'Comprobante verificado en extracto bancario.'));
  const pay = store.payments.find((p) => p.id === req.params.id);
  if (!pay) return sendError(res, 404, 'NOT_FOUND', 'Pago no encontrado.');
  pay.status = 'confirmed';
  pay.confirmedBy = req.user!.name;
  pay.confirmedAt = new Date().toISOString();
  pay.notes = note;
  const order = store.orders.find((o) => o.id === pay.orderId);
  if (order) {
    order.paymentStatus = 'confirmed';
    order.status = 'processing';
    order.sellerOrders.forEach((so) => {
      if (so.status === 'pending') so.status = 'preparing';
    });
    addNotification(order.buyerId, 'payment_confirmed', `Pago confirmado · ${order.orderNumber}`, `Tu comprobante fue validado. Notificación enviada por email y WhatsApp.`);
  }
  addAudit(req.user!, 'payment.manual_confirmed', 'payment', pay.id, { orderNumber: pay.orderNumber, note });
  return res.json({ payment: pay, order });
});

app.post('/api/v1/payments/manual/:id/reject', requireRole(['support', 'admin']), (req: AuthedRequest, res) => {
  const note = sanitizeText(String(req.body?.note || 'Comprobante ilegible o monto incorrecto.'));
  const pay = store.payments.find((p) => p.id === req.params.id);
  if (!pay) return sendError(res, 404, 'NOT_FOUND', 'Pago no encontrado.');
  pay.status = 'rejected';
  pay.notes = note;
  const order = store.orders.find((o) => o.id === pay.orderId);
  if (order) {
    order.paymentStatus = 'rejected';
    order.status = 'cancelled';
    addNotification(order.buyerId, 'payment_rejected', `Pago rechazado · ${order.orderNumber}`, note);
  }
  addAudit(req.user!, 'payment.manual_rejected', 'payment', pay.id, { orderNumber: pay.orderNumber, note });
  return res.json({ payment: pay });
});

// ---------- CHAT ----------
app.get('/api/v1/conversations', requireAuth, (req: AuthedRequest, res) => {
  const isStaff = req.user!.roles.includes('admin') || req.user!.roles.includes('support');
  const items = isStaff
    ? store.conversations
    : store.conversations.filter((c) => c.buyerId === req.user!.id || c.sellerId === req.user!.sellerId);
  return res.json({ items });
});

app.post('/api/v1/conversations', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ sellerId: z.string(), productId: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Datos de conversación inválidos.');
  const seller = store.sellers.find((s) => s.id === parsed.data.sellerId);
  if (!seller) return sendError(res, 404, 'NOT_FOUND', 'Vendedor no encontrado.');
  const existing = store.conversations.find((c) => c.buyerId === req.user!.id && c.sellerId === seller.id);
  if (existing) return res.json({ conversation: existing });
  const product = parsed.data.productId ? store.products.find((p) => p.id === parsed.data.productId) : undefined;
  const conv = {
    id: `conv-${Date.now()}`,
    buyerId: req.user!.id,
    buyerName: req.user!.name,
    sellerId: seller.id,
    sellerName: seller.storeName,
    productId: product?.id,
    productTitle: product?.title,
    lastMessageAt: new Date().toISOString(),
    unreadCount: 0,
    messages: [],
  };
  store.conversations.unshift(conv);
  return res.status(201).json({ conversation: conv });
});

app.post('/api/v1/conversations/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const body = String(req.body?.body || '').trim();
  if (!body || body.length > 1000) return sendError(res, 400, 'VALIDATION_ERROR', 'Mensaje vacío o demasiado largo.');
  const conv = store.conversations.find((c) => c.id === req.params.id);
  if (!conv) return sendError(res, 404, 'NOT_FOUND', 'Conversación no encontrada.');
  const filtered = filterChatMessage(body);
  const msg = {
    id: `m-${Date.now()}`,
    conversationId: conv.id,
    senderId: req.user!.id,
    senderName: req.user!.name,
    body: filtered.cleanBody,
    flagged: filtered.flagged,
    warning: filtered.warning,
    createdAt: new Date().toISOString(),
  };
  conv.messages.push(msg);
  conv.lastMessageAt = msg.createdAt;
  return res.status(201).json({ message: msg, warning: filtered.warning });
});

// ---------- REVIEWS & MODERATION ----------
app.post('/api/v1/reviews', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    productId: z.string(),
    orderId: z.string(),
    rating: z.number().int().min(1).max(5),
    title: z.string().min(3).max(80),
    body: z.string().min(10).max(800),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Completa título, calificación y comentario.');
  const prod = store.products.find((p) => p.id === parsed.data.productId);
  if (!prod) return sendError(res, 404, 'NOT_FOUND', 'Producto no encontrado.');
  const rev = {
    id: `rev-${Date.now()}`,
    productId: prod.id,
    productTitle: prod.title,
    sellerId: prod.sellerId,
    orderId: parsed.data.orderId,
    buyerId: req.user!.id,
    buyerName: req.user!.name,
    rating: parsed.data.rating,
    title: sanitizeText(parsed.data.title),
    body: sanitizeText(parsed.data.body),
    status: 'pending' as const,
    reported: false,
    createdAt: new Date().toISOString(),
  };
  store.reviews.unshift(rev);
  return res.status(201).json({ review: rev });
});

app.get('/api/v1/admin/moderation', requireRole(['moderator', 'support', 'admin']), (_req, res) => {
  return res.json({
    reviews: store.reviews.filter((r) => r.status === 'pending' || r.reported),
    products: store.products.filter((p) => p.status === 'pending_review'),
  });
});

app.post('/api/v1/admin/moderation/reviews/:id', requireRole(['moderator', 'support', 'admin']), (req: AuthedRequest, res) => {
  const action = req.body?.action === 'approve' ? 'approved' : 'rejected';
  const rev = store.reviews.find((r) => r.id === req.params.id);
  if (!rev) return sendError(res, 404, 'NOT_FOUND', 'Reseña no encontrada.');
  rev.status = action;
  rev.reported = false;
  if (action === 'approved') {
    const prod = store.products.find((p) => p.id === rev.productId);
    if (prod) {
      const total = prod.ratingAvg * prod.ratingCount + rev.rating;
      prod.ratingCount += 1;
      prod.ratingAvg = Number((total / prod.ratingCount).toFixed(2));
    }
  }
  addAudit(req.user!, `review.${action}`, 'review', rev.id);
  return res.json({ review: rev });
});

// ---------- DISPUTES ----------
app.get('/api/v1/disputes', requireAuth, (req: AuthedRequest, res) => {
  const isStaff = req.user!.roles.some((r) => ['admin', 'support', 'moderator'].includes(r));
  const items = isStaff ? store.disputes : store.disputes.filter((d) => d.openedBy === req.user!.id);
  return res.json({ items });
});

app.post('/api/v1/disputes', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    orderId: z.string(),
    reason: z.string().min(3).max(80),
    description: z.string().min(10).max(800),
    evidenceNote: z.string().max(300).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Describe el motivo de la disputa.');
  const order = store.orders.find((o) => o.id === parsed.data.orderId);
  if (!order) return sendError(res, 404, 'NOT_FOUND', 'Pedido no encontrado.');
  const so = order.sellerOrders[0];
  order.status = 'disputed';
  const disp = {
    id: `disp-${Date.now()}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    sellerOrderId: so.id,
    sellerName: so.sellerName,
    openedBy: req.user!.id,
    openedByName: req.user!.name,
    reason: sanitizeText(parsed.data.reason),
    description: sanitizeText(parsed.data.description),
    evidenceNote: parsed.data.evidenceNote ? sanitizeText(parsed.data.evidenceNote) : undefined,
    status: 'open' as const,
    messages: [],
    createdAt: new Date().toISOString(),
  };
  store.disputes.unshift(disp);
  addAudit(req.user!, 'dispute.opened', 'dispute', disp.id, { orderNumber: order.orderNumber });
  return res.status(201).json({ dispute: disp });
});

app.patch('/api/v1/disputes/:id/resolve', requireRole(['support', 'moderator', 'admin']), (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['resolved_buyer', 'resolved_seller', 'resolved_partial', 'closed']),
    resolution: z.string().min(5).max(400),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Indica el fallo y una nota de resolución.');
  const disp = store.disputes.find((d) => d.id === req.params.id);
  if (!disp) return sendError(res, 404, 'NOT_FOUND', 'Disputa no encontrada.');
  disp.status = parsed.data.status;
  disp.resolution = sanitizeText(parsed.data.resolution);
  disp.resolvedBy = req.user!.name;
  disp.resolvedAt = new Date().toISOString();
  addAudit(req.user!, 'dispute.resolved', 'dispute', disp.id, { status: parsed.data.status });
  return res.json({ dispute: disp });
});

// ---------- SELLER ONBOARDING & PANEL ----------
const sellerApplySchema = z.object({
  storeName: z.string().min(3).max(80),
  city: z.string().min(2).max(60),
  country: z.enum(['CU', 'US', 'ES']).default('CU'),
  description: z.string().min(10).max(500),
  returnsPolicy: z.string().min(5).max(400),
  shippingPolicy: z.string().min(5).max(400),
  planCode: z.enum(['starter', 'pro']).default('starter'),
  acceptsCod: z.boolean().default(true),
  idDocumentRef: z.string().min(4).max(60),
  payoutMethodType: z.enum(['bank_transfer', 'zelle', 'paypal']),
  payoutDetails: z.string().min(4).max(160),
});

app.post('/api/v1/seller/apply', requireAuth, (req: AuthedRequest, res) => {
  const parsed = sellerApplySchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Revisa los datos de tu tienda.', parsed.error.flatten());
  }
  const userRecord = store.users.find((u) => u.id === req.user!.id);
  if (!userRecord) return sendError(res, 404, 'NOT_FOUND', 'Usuario no encontrado.');

  const existingSeller = store.sellers.find((s) => s.userId === userRecord.id);
  if (existingSeller) {
    return sendError(res, 409, 'SELLER_EXISTS', 'Ya tienes una tienda registrada en esta cuenta.');
  }

  const baseSlug = sanitizeText(parsed.data.storeName)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const slug = `${baseSlug || 'tienda'}-${Math.floor(100 + Math.random() * 899)}`;
  const sellerId = `s-${Date.now()}`;

  const newSeller = {
    id: sellerId,
    userId: userRecord.id,
    storeName: sanitizeText(parsed.data.storeName),
    slug,
    description: sanitizeText(parsed.data.description),
    city: sanitizeText(parsed.data.city),
    country: parsed.data.country,
    status: 'active' as const,
    commissionRate: parsed.data.planCode === 'pro' ? 0.08 : 0.1,
    planCode: parsed.data.planCode,
    ratingAvg: 5.0,
    ratingCount: 0,
    acceptsCod: parsed.data.acceptsCod,
    verified: true,
    responseTimeMin: 15,
    returnsPolicy: sanitizeText(parsed.data.returnsPolicy),
    shippingPolicy: sanitizeText(parsed.data.shippingPolicy),
  };

  store.sellers.unshift(newSeller);
  if (!userRecord.roles.includes('seller')) {
    userRecord.roles = [...userRecord.roles, 'seller'];
  }
  userRecord.sellerId = sellerId;

  const pub = publicUser(userRecord);
  const token = signSessionToken(pub.id, pub.roles);
  addAudit(pub, 'seller.created', 'seller', sellerId, {
    storeName: newSeller.storeName,
    plan: newSeller.planCode,
    payoutMethod: parsed.data.payoutMethodType,
    idDocumentRef: sanitizeText(parsed.data.idDocumentRef),
  });
  addNotification(pub.id, 'seller_approved', `¡Tu tienda "${newSeller.storeName}" está activa!`, 'Ya puedes publicar productos y servicios desde el Panel de Vendedor.');

  return res.status(201).json({ seller: newSeller, user: pub, token });
});

app.get('/api/v1/seller/dashboard', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const sellerId = req.user!.sellerId || 's-1';
  const seller = store.sellers.find((s) => s.id === sellerId) || store.sellers[0];
  const products = store.products.filter((p) => p.sellerId === seller.id);
  const sellerOrders = store.orders.flatMap((o) => o.sellerOrders.filter((so) => so.sellerId === seller.id));
  const revenue = sellerOrders.reduce((acc, so) => acc + so.subtotal, 0);
  const commissions = sellerOrders.reduce((acc, so) => acc + so.commissionAmount, 0);
  const lowStock = products.filter((p) => p.type !== 'digital' && p.stock <= 6);
  const chart = [
    { day: 'Lun', sales: 185, orders: 2 },
    { day: 'Mar', sales: 320, orders: 4 },
    { day: 'Mié', sales: 245, orders: 3 },
    { day: 'Jue', sales: 490, orders: 5 },
    { day: 'Vie', sales: 615, orders: 6 },
    { day: 'Sáb', sales: 430, orders: 4 },
    { day: 'Dom', sales: 280, orders: 3 },
  ];
  return res.json({
    seller,
    stats: {
      totalSales: Number(revenue.toFixed(2)),
      orderCount: sellerOrders.length,
      commissions: Number(commissions.toFixed(2)),
      netPayout: Number((revenue - commissions).toFixed(2)),
      lowStockCount: lowStock.length,
      conversionRate: 3.8,
      avgTicket: sellerOrders.length > 0 ? Number((revenue / sellerOrders.length).toFixed(2)) : 0,
    },
    chart,
    products,
    sellerOrders,
    lowStock,
    coupons: store.coupons.filter((c) => c.sellerId === seller.id),
    payouts: store.payouts.filter((p) => p.sellerId === seller.id),
  });
});

const sellerProductPricesSchema = z.object({
  USD: z.number().positive().max(100000).optional(),
  CUP: z.number().positive().max(50000000).optional(),
  EUR: z.number().positive().max(100000).optional(),
});

const sellerProductCreateSchema = z.object({
  title: z.string().min(3).max(120),
  categoryId: z.string(),
  type: z.enum(['physical', 'service', 'digital']),
  prices: sellerProductPricesSchema,
  stock: z.number().int().min(0).max(9999),
  description: z.string().min(10).max(1000),
});

app.post('/api/v1/seller/products', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const parsed = sellerProductCreateSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Completa todos los campos del producto.', parsed.error.flatten());
  const { prices } = parsed.data;
  const primaryCurrency: 'USD' | 'CUP' | 'EUR' = prices.USD ? 'USD' : prices.CUP ? 'CUP' : 'EUR';
  const primaryPrice = prices[primaryCurrency];
  if (!primaryPrice || primaryPrice <= 0) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Debes definir un precio válido en al menos una moneda (USD, CUP o EUR).');
  }
  const sellerId = req.user!.sellerId || 's-1';
  const id = `p-${Date.now()}`;
  const sku = `SKU-${Math.floor(1000 + Math.random() * 8999)}`;
  const product = {
    id,
    sellerId,
    categoryId: parsed.data.categoryId,
    type: parsed.data.type,
    title: sanitizeText(parsed.data.title),
    titleEn: sanitizeText(parsed.data.title),
    slug: `prod-${Date.now()}`,
    description: sanitizeText(parsed.data.description),
    descriptionEn: sanitizeText(parsed.data.description),
    price: primaryPrice,
    currency: primaryCurrency,
    prices,
    stock: parsed.data.stock,
    sku,
    condition: 'new' as const,
    accentHue: '#1D4ED8',
    tags: [parsed.data.type, 'nuevo'],
    status: 'active' as const,
    ratingAvg: 5,
    ratingCount: 0,
    featured: false,
    variants: [{ id: `v-${Date.now()}`, name: 'Estándar', sku: `${sku}-A`, price: primaryPrice, prices, stock: parsed.data.stock }],
    createdAt: new Date().toISOString(),
  };
  store.products.unshift(product);
  addAudit(req.user!, 'product.created', 'product', id, { title: product.title, prices });
  return res.status(201).json({ product });
});

const sellerProductUpdateSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  categoryId: z.string().optional(),
  type: z.enum(['physical', 'service', 'digital']).optional(),
  prices: sellerProductPricesSchema.optional(),
  stock: z.number().int().min(0).max(9999).optional(),
  status: z.enum(['active', 'paused']).optional(),
  description: z.string().min(10).max(1000).optional(),
});

app.patch('/api/v1/seller/products/:id', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const product = store.products.find((p) => p.id === req.params.id);
  if (!product) return sendError(res, 404, 'NOT_FOUND', 'Producto no encontrado.');
  const isAdmin = req.user!.roles.includes('admin');
  if (!isAdmin && product.sellerId !== req.user!.sellerId) {
    return sendError(res, 403, 'FORBIDDEN', 'Solo puedes editar productos de tu propia tienda.');
  }
  const parsed = sellerProductUpdateSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, 'VALIDATION_ERROR', 'Datos inválidos al editar producto.', parsed.error.flatten());

  const d = parsed.data;
  if (d.title !== undefined) {
    product.title = sanitizeText(d.title);
    product.titleEn = sanitizeText(d.title);
  }
  if (d.description !== undefined) {
    product.description = sanitizeText(d.description);
    product.descriptionEn = sanitizeText(d.description);
  }
  if (d.categoryId !== undefined) product.categoryId = d.categoryId;
  if (d.type !== undefined) product.type = d.type;
  if (d.stock !== undefined) {
    product.stock = d.stock;
    if (product.variants[0]) product.variants[0].stock = d.stock;
  }
  if (d.status !== undefined) product.status = d.status;
  if (d.prices !== undefined) {
    const primaryCur: 'USD' | 'CUP' | 'EUR' = d.prices.USD ? 'USD' : d.prices.CUP ? 'CUP' : 'EUR';
    const primaryVal = d.prices[primaryCur];
    if (!primaryVal || primaryVal <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Define al menos una moneda con precio mayor a 0.');
    }
    product.prices = d.prices;
    product.price = primaryVal;
    product.currency = primaryCur;
    if (product.variants[0]) {
      product.variants[0].price = primaryVal;
      product.variants[0].prices = d.prices;
    }
  }
  addAudit(req.user!, 'product.updated', 'product', product.id, { title: product.title, status: product.status, prices: product.prices });
  return res.json({ product });
});

app.delete('/api/v1/seller/products/:id', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const idx = store.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return sendError(res, 404, 'NOT_FOUND', 'Producto no encontrado.');
  const product = store.products[idx];
  const isAdmin = req.user!.roles.includes('admin');
  if (!isAdmin && product.sellerId !== req.user!.sellerId) {
    return sendError(res, 403, 'FORBIDDEN', 'Solo puedes eliminar productos de tu propia tienda.');
  }
  store.products.splice(idx, 1);
  addAudit(req.user!, 'product.deleted', 'product', product.id, { title: product.title });
  return res.json({ ok: true, deletedId: product.id });
});

// ---------- ADMIN ----------
app.get('/api/v1/admin/overview', requireRole(['admin', 'support', 'moderator']), (_req, res) => {
  return res.json({
    users: store.users.map(publicUser),
    sellers: store.sellers,
    payouts: store.payouts,
    auditLogs: store.auditLogs.slice(0, 40),
    exchangeRates: store.exchangeRates,
    countryConfigs: store.countryConfigs,
    metrics: {
      totalUsers: store.users.length,
      activeSellers: store.sellers.filter((s) => s.status === 'active').length,
      totalProducts: store.products.length,
      pendingManualPayments: store.payments.filter((p) => p.status === 'pending_review').length,
      openDisputes: store.disputes.filter((d) => d.status === 'open').length,
      pendingReviews: store.reviews.filter((r) => r.status === 'pending').length,
      gmv: Number(store.orders.reduce((a, o) => a + o.total, 0).toFixed(2)),
    },
  });
});

app.post('/api/v1/admin/payouts/:id/approve', requireRole(['admin']), (req: AuthedRequest, res) => {
  const po = store.payouts.find((p) => p.id === req.params.id);
  if (!po) return sendError(res, 404, 'NOT_FOUND', 'Payout no encontrado.');
  po.status = po.status === 'pending' ? 'approved' : 'paid';
  if (po.status === 'paid') po.reference = `PY-${Math.floor(10000 + Math.random() * 89999)}`;
  addAudit(req.user!, `payout.${po.status}`, 'payout', po.id, { seller: po.sellerName, amount: po.amount });
  return res.json({ payout: po });
});

app.get('/api/v1/admin/payouts/export', requireRole(['admin']), (_req, res) => {
  const header = 'id,seller,amount,currency,method,status,period,reference\n';
  const rows = store.payouts
    .map((p) => `${p.id},"${p.sellerName}",${p.amount.toFixed(2)},${p.currency},"${p.method}",${p.status},"${p.periodLabel}",${p.reference || ''}`)
    .join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="mercado-payouts.csv"');
  return res.send(header + rows);
});

app.patch('/api/v1/admin/exchange-rate', requireRole(['admin']), (req: AuthedRequest, res) => {
  const cup = Number(req.body?.USD_CUP);
  if (!cup || Number.isNaN(cup) || cup < 10 || cup > 2000) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Tasa USD/CUP fuera de rango.');
  }
  store.exchangeRates.USD_CUP = cup;
  store.exchangeRates.updatedAt = new Date().toISOString();
  addAudit(req.user!, 'settings.exchange_rate_updated', 'exchange_rate', 'USD_CUP', { rate: cup });
  return res.json({ exchangeRates: store.exchangeRates });
});

// ---------- AFFILIATES ----------
app.get('/api/v1/affiliate/me', requireAuth, (req: AuthedRequest, res) => {
  const code = req.user!.affiliateCode || 'CAMILA10';
  const stats = store.affiliateStats[code] || {
    code,
    commissionRate: 0.03,
    clicks: 0,
    conversions: 0,
    totalEarned: 0,
    pendingBalance: 0,
    referrals: [],
  };
  return res.json({ stats });
});

// ---------- NOTIFICATIONS ----------
app.get('/api/v1/notifications', requireAuth, (req: AuthedRequest, res) => {
  const items = store.notifications.filter((n) => n.userId === req.user!.id);
  return res.json({ items });
});

app.post('/api/v1/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  store.notifications.forEach((n) => {
    if (n.userId === req.user!.id) n.read = true;
  });
  return res.json({ ok: true });
});

// ---------- MOUNT VITE / STATIC ----------
async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mercado server listening on http://localhost:${PORT}`);
  });
}

start();
