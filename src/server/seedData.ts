import type {
  AffiliateStats,
  AuditLog,
  Category,
  Conversation,
  CountryConfig,
  Coupon,
  Dispute,
  ExchangeRates,
  NotificationItem,
  Order,
  Payment,
  Payout,
  Product,
  Review,
  Role,
  Seller,
  ShippingMethod,
  UserPublic,
} from '../types/mercado.ts';
import { hashPassword } from './security.ts';
import { randomBytes } from 'node:crypto';

export interface StoredUser extends UserPublic {
  passwordHash: string;
}

export interface MercadoStore {
  users: StoredUser[];
  categories: Category[];
  sellers: Seller[];
  products: Product[];
  shippingMethods: ShippingMethod[];
  coupons: Coupon[];
  orders: Order[];
  payments: Payment[];
  reviews: Review[];
  conversations: Conversation[];
  disputes: Dispute[];
  payouts: Payout[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  countryConfigs: CountryConfig[];
  exchangeRates: ExchangeRates;
  affiliateStats: Record<string, AffiliateStats>;
}

const IMAGE_SOLAR = '/src/assets/images/product_solar_kit_1798024319478.jpg';
const IMAGE_COFFEE = '/src/assets/images/product_coffee_roast_1798024318410.jpg';
const IMAGE_PHONE = '/src/assets/images/product_smartphone_hub_1798024320462.jpg';
const IMAGE_LEATHER = '/src/assets/images/product_leather_satchel_1798024320553.jpg';
const IMAGE_INVERTER = '/src/assets/images/product_inverter_battery_1798024320947.jpg';
export const HERO_IMAGE = '/src/assets/images/hero_mercado_cuba_1798024320888.jpg';

export function createInitialStore(): MercadoStore {
  const defaultHash = hashPassword(process.env.SEED_DEMO_PASSWORD || randomBytes(18).toString('base64url'));

  const users: StoredUser[] = [
    {
      id: 'u-buyer',
      email: 'camila@mercado.cu',
      name: 'Camila Rodríguez',
      locale: 'es',
      country: 'CU',
      currency: 'USD',
      roles: ['buyer', 'affiliate'],
      status: 'active',
      twoFactorEnabled: false,
      affiliateCode: 'CAMILA10',
      passwordHash: defaultHash,
      createdAt: '2026-10-02T14:20:00Z',
    },
    {
      id: 'u-seller',
      email: 'solhabana@mercado.cu',
      name: 'Ernesto Delgado',
      locale: 'es',
      country: 'CU',
      currency: 'USD',
      roles: ['seller', 'buyer'],
      status: 'active',
      twoFactorEnabled: true,
      sellerId: 's-1',
      passwordHash: defaultHash,
      createdAt: '2026-09-12T09:00:00Z',
    },
    {
      id: 'u-courier',
      email: 'mensajero@mercado.cu',
      name: 'Yoel Martí',
      locale: 'es',
      country: 'CU',
      currency: 'USD',
      roles: ['courier', 'buyer'],
      status: 'active',
      twoFactorEnabled: false,
      passwordHash: defaultHash,
      createdAt: '2026-10-18T11:30:00Z',
    },
    {
      id: 'u-support',
      email: 'soporte@mercado.cu',
      name: 'Laura Valdés',
      locale: 'es',
      country: 'CU',
      currency: 'USD',
      roles: ['support', 'moderator', 'buyer'],
      status: 'active',
      twoFactorEnabled: true,
      passwordHash: defaultHash,
      createdAt: '2026-08-05T08:15:00Z',
    },
    {
      id: 'u-admin',
      email: 'admin@mercado.cu',
      name: 'Mateo Herrera',
      locale: 'es',
      country: 'CU',
      currency: 'USD',
      roles: ['admin', 'support', 'moderator', 'buyer'],
      status: 'active',
      twoFactorEnabled: true,
      passwordHash: defaultHash,
      createdAt: '2026-07-01T10:00:00Z',
    },
  ];

  const categories: Category[] = [
    { id: 'c-solar', parentId: null, name: 'Energía Solar', nameEn: 'Solar Power', slug: 'energia-solar', type: 'physical', icon: 'sun', commissionRate: 0.08, sortOrder: 1 },
    { id: 'c-tech', parentId: null, name: 'Electrónica', nameEn: 'Electronics', slug: 'electronica', type: 'physical', icon: 'smartphone', commissionRate: 0.09, sortOrder: 2 },
    { id: 'c-food', parentId: null, name: 'Alimentos y Café', nameEn: 'Food & Coffee', slug: 'alimentos-cafe', type: 'physical', icon: 'coffee', commissionRate: 0.12, sortOrder: 3 },
    { id: 'c-fashion', parentId: null, name: 'Moda y Cuero', nameEn: 'Fashion & Leather', slug: 'moda-cuero', type: 'physical', icon: 'shopping-bag', commissionRate: 0.12, sortOrder: 4 },
    { id: 'c-digital', parentId: null, name: 'Servicios y Digital', nameEn: 'Services & Digital', slug: 'servicios-digitales', type: 'service', icon: 'layers', commissionRate: 0.10, sortOrder: 5 },
  ];

  const sellerSeeds: Array<{ name: string; slug: string; city: string; country: string; pro: boolean; desc: string; rating: number; count: number; cod: boolean }> = [
    { name: 'SolHabana Energía', slug: 'solhabana-energia', city: 'La Habana', country: 'CU', pro: true, desc: 'Estaciones solares portátiles, inversores híbridos y soporte técnico certificado en toda la isla.', rating: 4.9, count: 128, cod: true },
    { name: 'Café Sierra Maestra', slug: 'cafe-sierra-maestra', city: 'Santiago de Cuba', country: 'CU', pro: true, desc: 'Tueste artesanal semanal directo desde productores de montaña con empaque sellado al vacío.', rating: 4.8, count: 94, cod: true },
    { name: 'Vedado Tech Hub', slug: 'vedado-tech-hub', city: 'La Habana', country: 'CU', pro: true, desc: 'Teléfonos desbloqueados, powerbanks PD, cables reforzados y garantía real de 6 meses.', rating: 4.7, count: 215, cod: true },
    { name: 'Taller Obispo Cuero', slug: 'taller-obispo-cuero', city: 'La Habana', country: 'CU', pro: false, desc: 'Marroquinería hecha a mano en cuero genuino con herrajes de latón macizo.', rating: 4.9, count: 67, cod: true },
    { name: 'Matanzas Inversores', slug: 'matanzas-inversores', city: 'Matanzas', country: 'CU', pro: true, desc: 'Baterías LiFePO4, paneles monocristalinos e instalación residencial profesional.', rating: 4.8, count: 52, cod: false },
    { name: 'Despensa Caribeña', slug: 'despensa-caribena', city: 'Camagüey', country: 'CU', pro: false, desc: 'Combos familiares de alimentos secos, aceites y productos esenciales con entrega rápida.', rating: 4.6, count: 81, cod: true },
    { name: 'Estudio Digital Miramar', slug: 'estudio-digital-miramar', city: 'La Habana', country: 'CU', pro: false, desc: 'Plantillas de gestión, licencias de software verificadas y asesoría técnica remota.', rating: 4.7, count: 43, cod: false },
    { name: 'Reparaciones Express CU', slug: 'reparaciones-express-cu', city: 'Santa Clara', country: 'CU', pro: false, desc: 'Instalación solar, diagnóstico eléctrico residencial y mantenimiento de equipos.', rating: 4.8, count: 38, cod: true },
    { name: 'Miami Directo Cargo', slug: 'miami-directo-cargo', city: 'Miami', country: 'US', pro: true, desc: 'Envíos consolidados puerta a puerta hacia La Habana y provincias con tracking completo.', rating: 4.6, count: 149, cod: false },
    { name: 'Madrid Artesanía', slug: 'madrid-artesania', city: 'Madrid', country: 'ES', pro: false, desc: 'Accesorios y artículos seleccionados desde Europa para envíos familiares.', rating: 4.7, count: 29, cod: false },
  ];

  const sellers: Seller[] = sellerSeeds.map((s, idx) => ({
    id: `s-${idx + 1}`,
    userId: idx === 0 ? 'u-seller' : `u-s-${idx + 1}`,
    storeName: s.name,
    slug: s.slug,
    description: s.desc,
    city: s.city,
    country: s.country,
    status: 'active',
    commissionRate: s.pro ? 0.08 : 0.1,
    planCode: s.pro ? 'pro' : 'starter',
    ratingAvg: s.rating,
    ratingCount: s.count,
    acceptsCod: s.cod,
    verified: true,
    responseTimeMin: 12 + idx * 4,
    returnsPolicy: 'Devolución gratuita dentro de 7 días si el artículo presenta defecto o no coincide con la descripción.',
    shippingPolicy: 'Despacho en 24h hábiles dentro de ciudad y de 2 a 5 días hacia otras provincias.',
  }));

  const flagshipProducts: Product[] = [
    {
      id: 'p-1',
      sellerId: 's-1',
      categoryId: 'c-solar',
      type: 'physical',
      title: 'Estación Solar Portátil 600W + Panel Plegable',
      titleEn: 'Portable Solar Power Station 600W + Foldable Panel',
      slug: 'estacion-solar-portatil-600w',
      description: 'Batería LiFePO4 de larga vida útil con salida AC 110V, dos puertos USB-C PD y panel solar plegable de 100W. Ideal para mantener ventiladores, laptops, routers y luces encendidas durante apagones.',
      descriptionEn: 'Long-life LiFePO4 battery station with 110V AC output, dual USB-C PD ports, and 100W foldable solar panel.',
      price: 385,
      currency: 'USD',
      prices: { USD: 385, CUP: 125000, EUR: 355 },
      stock: 14,
      sku: 'SOL-600-KIT',
      condition: 'new',
      imageUrl: IMAGE_SOLAR,
      accentHue: '#0F172A',
      tags: ['solar', 'bateria', 'apagon', 'lifepo4', 'energia'],
      status: 'active',
      ratingAvg: 4.9,
      ratingCount: 42,
      featured: true,
      variants: [
        { id: 'v-1a', name: 'Kit 600W + Panel 100W', sku: 'SOL-600-100', price: 385, prices: { USD: 385, CUP: 125000, EUR: 355 }, stock: 9 },
        { id: 'v-1b', name: 'Solo Estación 600W', sku: 'SOL-600-ONLY', price: 295, prices: { USD: 295, CUP: 96000, EUR: 272 }, stock: 5 },
      ],
      createdAt: '2026-11-01T10:00:00Z',
    },
    {
      id: 'p-2',
      sellerId: 's-2',
      categoryId: 'c-food',
      type: 'physical',
      title: 'Café en Grano Sierra Maestra (Pack 2 × 500g)',
      titleEn: 'Sierra Maestra Whole Bean Coffee (2 × 500g Pack)',
      slug: 'cafe-grano-sierra-maestra-1kg',
      description: 'Cosecha de altura tostada semanalmente en Santiago de Cuba. Notas intensas a cacao amargo y caramelo oscuro, empaque kraft con válvula unidireccional.',
      descriptionEn: 'High-altitude harvest freshly roasted weekly in Santiago de Cuba. Rich notes of dark cocoa and roasted caramel.',
      price: 24,
      currency: 'USD',
      prices: { USD: 24, CUP: 7800, EUR: 22 },
      stock: 48,
      sku: 'CAF-SM-1KG',
      condition: 'handmade',
      imageUrl: IMAGE_COFFEE,
      accentHue: '#3F2D21',
      tags: ['cafe', 'artesanal', 'santiago', 'alimentos'],
      status: 'active',
      ratingAvg: 4.9,
      ratingCount: 63,
      featured: true,
      variants: [
        { id: 'v-2a', name: 'Grano entero · 1kg', sku: 'CAF-SM-G', price: 24, prices: { USD: 24, CUP: 7800, EUR: 22 }, stock: 30 },
        { id: 'v-2b', name: 'Molido espresso · 1kg', sku: 'CAF-SM-M', price: 25, prices: { USD: 25, CUP: 8100, EUR: 23 }, stock: 18 },
      ],
      createdAt: '2026-11-04T09:00:00Z',
    },
    {
      id: 'p-3',
      sellerId: 's-3',
      categoryId: 'c-tech',
      type: 'physical',
      title: 'Smartphone Desbloqueado + Powerbank PD 20,000mAh',
      titleEn: 'Unlocked Smartphone + 20,000mAh PD Powerbank',
      slug: 'smartphone-desbloqueado-powerbank-pd',
      description: 'Teléfono dual SIM compatible con todas las bandas 4G/LTE, acompañado de batería externa de carga rápida USB-C y cable trenzado reforzado.',
      descriptionEn: 'Dual-SIM unlocked smartphone compatible with all 4G/LTE bands, paired with a fast-charging USB-C powerbank.',
      price: 249,
      currency: 'USD',
      prices: { USD: 249, CUP: 82000, EUR: 230 },
      stock: 11,
      sku: 'TEC-PH-HUB',
      condition: 'new',
      imageUrl: IMAGE_PHONE,
      accentHue: '#1E293B',
      tags: ['telefono', 'smartphone', 'powerbank', 'usbc'],
      status: 'active',
      ratingAvg: 4.8,
      ratingCount: 29,
      featured: true,
      variants: [
        { id: 'v-3a', name: '128GB Negro Mate', sku: 'TEC-PH-128', price: 249, prices: { USD: 249, CUP: 82000, EUR: 230 }, stock: 7 },
        { id: 'v-3b', name: '256GB Negro Mate', sku: 'TEC-PH-256', price: 289, prices: { USD: 289, CUP: 95000, EUR: 268 }, stock: 4 },
      ],
      createdAt: '2026-11-06T12:00:00Z',
    },
    {
      id: 'p-4',
      sellerId: 's-4',
      categoryId: 'c-fashion',
      type: 'physical',
      title: 'Bolso Bandolera en Cuero Genuino Coñac',
      titleEn: 'Hand-Stitched Cognac Leather Satchel',
      slug: 'bolso-cuero-genuino-conac',
      description: 'Elaborado a mano en La Habana Vieja con piel curtida vegetal, hebillas de latón envejecido y correa ajustable. Capacidad para tablet de 11 pulgadas.',
      descriptionEn: 'Handcrafted in Old Havana from vegetable-tanned full-grain leather with antique brass buckles.',
      price: 78,
      currency: 'USD',
      prices: { USD: 78, CUP: 25000, EUR: 72 },
      stock: 7,
      sku: 'MOD-CU-004',
      condition: 'handmade',
      imageUrl: IMAGE_LEATHER,
      accentHue: '#6B3E26',
      tags: ['cuero', 'bolso', 'artesania', 'habana'],
      status: 'active',
      ratingAvg: 5.0,
      ratingCount: 19,
      featured: true,
      variants: [
        { id: 'v-4a', name: 'Coñac Clásico', sku: 'MOD-CU-CN', price: 78, prices: { USD: 78, CUP: 25000, EUR: 72 }, stock: 5 },
        { id: 'v-4b', name: 'Tabaco Oscuro', sku: 'MOD-CU-TB', price: 82, prices: { USD: 82, CUP: 26500, EUR: 76 }, stock: 2 },
      ],
      createdAt: '2026-11-08T15:00:00Z',
    },
    {
      id: 'p-5',
      sellerId: 's-5',
      categoryId: 'c-solar',
      type: 'physical',
      title: 'Inversor Híbrido Mural LiFePO4 3.5kW',
      titleEn: 'Wall-Mount Hybrid LiFePO4 Inverter 3.5kW',
      slug: 'inversor-hibrido-mural-3500w',
      description: 'Unidad residencial compacta con pantalla integrada, conmutación automática en 10ms y protección contra picos de voltaje para refrigeradores y aires inverter.',
      descriptionEn: 'Compact wall-mounted residential backup unit with 10ms auto-switchover and surge protection.',
      price: 890,
      currency: 'USD',
      prices: { USD: 890, CUP: 290000, EUR: 820 },
      stock: 4,
      sku: 'INV-3500-PRO',
      condition: 'new',
      imageUrl: IMAGE_INVERTER,
      accentHue: '#334155',
      tags: ['inversor', 'bateria', 'solar', 'respaldo'],
      status: 'active',
      ratingAvg: 4.9,
      ratingCount: 17,
      featured: true,
      variants: [{ id: 'v-5a', name: '3.5kW · 5.1kWh', sku: 'INV-3500-5', price: 890, prices: { USD: 890, CUP: 290000, EUR: 820 }, stock: 4 }],
      createdAt: '2026-11-10T11:00:00Z',
    },
    {
      id: 'p-6',
      sellerId: 's-7',
      categoryId: 'c-digital',
      type: 'digital',
      title: 'Pack Plantillas Contables & Control de Stock (Offline)',
      titleEn: 'Offline Accounting & Inventory Template Suite',
      slug: 'pack-plantillas-contables-offline',
      description: 'Hojas automatizadas en formato XLSX y PDF listas para trabajar sin conexión: caja diaria CUP/USD, control de inventario y cálculo de comisiones.',
      descriptionEn: 'Automated offline-ready spreadsheets and PDF guides for daily cash ledger, inventory tracking, and margin math.',
      price: 18,
      currency: 'USD',
      prices: { USD: 18, CUP: 5800, EUR: 17 },
      stock: 999,
      sku: 'DIG-ACC-01',
      condition: 'new',
      accentHue: '#1D4ED8',
      tags: ['digital', 'plantilla', 'offline', 'pyme'],
      status: 'active',
      ratingAvg: 4.8,
      ratingCount: 34,
      featured: true,
      variants: [{ id: 'v-6a', name: 'Descarga inmediata', sku: 'DIG-ACC-DL', price: 18, prices: { USD: 18, CUP: 5800, EUR: 17 }, stock: 999 }],
      createdAt: '2026-11-11T08:00:00Z',
    },
  ];

  // Expand to 50 total realistic catalog products across all 10 sellers & 5 categories
  const extraTitles: Array<{ t: string; te: string; c: string; type: 'physical' | 'service' | 'digital'; p: number; img?: string }> = [
    { t: 'Lámpara LED Recargable Solar 20W', te: 'Solar Rechargeable LED Lamp 20W', c: 'c-solar', type: 'physical', p: 22, img: IMAGE_SOLAR },
    { t: 'Ventilador Recargable Silencioso 16"', te: 'Silent Rechargeable Fan 16"', c: 'c-solar', type: 'physical', p: 68 },
    { t: 'Panel Solar Monocristalino 200W', te: 'Monocrystalline Solar Panel 200W', c: 'c-solar', type: 'physical', p: 135, img: IMAGE_SOLAR },
    { t: 'Protector de Voltaje Digital 220V', te: 'Digital Voltage Protector 220V', c: 'c-solar', type: 'physical', p: 29 },
    { t: 'Router Wi-Fi 6 Dual Band con Mini-UPS', te: 'Wi-Fi 6 Router with Mini-UPS', c: 'c-tech', type: 'physical', p: 74, img: IMAGE_PHONE },
    { t: 'Audífonos Bluetooth Cancelación Ruido', te: 'Active Noise Cancelling Earbuds', c: 'c-tech', type: 'physical', p: 42 },
    { t: 'Cable USB-C 100W Trenzado (2m)', te: 'Braided 100W USB-C Cable (2m)', c: 'c-tech', type: 'physical', p: 14, img: IMAGE_PHONE },
    { t: 'Aceite de Oliva Extra Virgen 1L', te: 'Extra Virgin Olive Oil 1L', c: 'c-food', type: 'physical', p: 19 },
    { t: 'Miel Orgánica de Baracoa 750ml', te: 'Organic Baracoa Honey 750ml', c: 'c-food', type: 'physical', p: 15, img: IMAGE_COFFEE },
    { t: 'Combo Despensa Esencial Semanal', te: 'Essential Weekly Pantry Box', c: 'c-food', type: 'physical', p: 54 },
    { t: 'Billetera Minimalista Cuero Negro', te: 'Minimalist Black Leather Wallet', c: 'c-fashion', type: 'physical', p: 32, img: IMAGE_LEATHER },
    { t: 'Cinturón Artesanal Hebilla Latón', te: 'Handcrafted Leather Belt', c: 'c-fashion', type: 'physical', p: 38, img: IMAGE_LEATHER },
    { t: 'Instalación Residencial de Paneles', te: 'Residential Solar Installation', c: 'c-digital', type: 'service', p: 120 },
    { t: 'Diagnóstico Eléctrico a Domicilio', te: 'Home Electrical Diagnostics', c: 'c-digital', type: 'service', p: 35 },
    { t: 'Guía PDF Energía Solar Doméstica', te: 'Home Solar Engineering Guide PDF', c: 'c-digital', type: 'digital', p: 12 },
  ];

  const products: Product[] = [...flagshipProducts];
  for (let i = 7; i <= 50; i++) {
    const tmpl = extraTitles[(i - 7) % extraTitles.length];
    const seller = sellers[(i - 1) % sellers.length];
    const price = tmpl.p + ((i % 4) * 3);
    const suffix = i > 21 ? ` · Edición ${Math.ceil((i - 6) / extraTitles.length)}` : '';
    const sellerPrices = {
      USD: price,
      CUP: Math.round(price * (310 + (i % 5) * 10) / 100) * 100,
      EUR: Number((price * 0.92).toFixed(2)),
    };
    products.push({
      id: `p-${i}`,
      sellerId: seller.id,
      categoryId: tmpl.c,
      type: tmpl.type,
      title: `${tmpl.t}${suffix}`,
      titleEn: `${tmpl.te}${i > 21 ? ` · Edition ${Math.ceil((i - 6) / extraTitles.length)}` : ''}`,
      slug: `producto-${i}`,
      description: `Publicado y verificado por ${seller.storeName} (${seller.city}). Incluye protección de pago en custodia de 7 días y soporte directo por chat.`,
      descriptionEn: `Listed and verified by ${seller.storeName} (${seller.city}). Includes 7-day escrow buyer protection and direct chat support.`,
      price,
      currency: 'USD',
      prices: sellerPrices,
      stock: tmpl.type === 'digital' ? 999 : 4 + (i % 20),
      sku: `MRC-${String(i).padStart(4, '0')}`,
      condition: i % 5 === 0 ? 'handmade' : 'new',
      imageUrl: tmpl.img,
      accentHue: ['#0F172A', '#1E3A5F', '#334155', '#1E293B', '#475569'][i % 5],
      tags: [tmpl.type, seller.city.toLowerCase(), 'verificado'],
      status: 'active',
      ratingAvg: Number((4.4 + (i % 6) * 0.1).toFixed(1)),
      ratingCount: 6 + (i % 35),
      featured: false,
      variants: [{ id: `v-${i}-a`, name: 'Estándar', sku: `MRC-${String(i).padStart(4, '0')}-A`, price, prices: sellerPrices, stock: tmpl.type === 'digital' ? 999 : 4 + (i % 20) }],
      durationMinutes: tmpl.type === 'service' ? 90 : undefined,
      serviceLocation: tmpl.type === 'service' ? seller.city : undefined,
      createdAt: new Date(Date.now() - i * 86400_000).toISOString(),
    });
  }

  const shippingMethods: ShippingMethod[] = [
    { id: 'sm-habana', name: 'Mensajería La Habana (24h)', nameEn: 'Havana Express Courier (24h)', countries: ['CU'], cities: ['La Habana', 'Vedado', 'Playa', 'Centro Habana'], price: 4, currency: 'USD', etaDaysMin: 1, etaDaysMax: 1, isActive: true },
    { id: 'sm-nacional', name: 'Envío Nacional Provincias', nameEn: 'National Province Shipping', countries: ['CU'], cities: ['Santiago de Cuba', 'Matanzas', 'Camagüey', 'Santa Clara', 'Holguín'], price: 9.5, currency: 'USD', etaDaysMin: 2, etaDaysMax: 5, isActive: true },
    { id: 'sm-pickup', name: 'Recogida en Tienda', nameEn: 'In-Store Pickup', countries: ['CU', 'US', 'ES'], cities: [], price: 0, currency: 'USD', etaDaysMin: 0, etaDaysMax: 1, isActive: true },
    { id: 'sm-intl', name: 'Courier Internacional USA → Cuba', nameEn: 'International USA → Cuba', countries: ['US', 'CU'], cities: ['Miami', 'La Habana'], price: 18, currency: 'USD', etaDaysMin: 5, etaDaysMax: 10, isActive: true },
  ];

  const coupons: Coupon[] = [
    { id: 'cp-1', code: 'BIENVENIDO10', type: 'percentage', value: 10, minOrder: 25, maxUses: 500, usedCount: 64, sellerId: null, scope: 'global', isActive: true },
    { id: 'cp-2', code: 'ENVIOGRATIS', type: 'free_shipping', value: 0, minOrder: 80, maxUses: 200, usedCount: 18, sellerId: null, scope: 'global', isActive: true },
    { id: 'cp-3', code: 'SOLAR20', type: 'fixed', value: 20, minOrder: 200, maxUses: 50, usedCount: 9, sellerId: 's-1', scope: 'seller', isActive: true },
  ];

  // Seed 20 realistic orders across states
  const orders: Order[] = [];
  const payments: Payment[] = [];
  const stateCycle: Array<{ os: Order['status']; sos: Order['sellerOrders'][0]['status']; ps: Payment['status']; pm: Payment['method']; sh: Order['sellerOrders'][0]['shipment']['status'] }> = [
    { os: 'pending_review', sos: 'pending', ps: 'pending_review', pm: 'manual_transfer', sh: 'pending' },
    { os: 'pending_review', sos: 'pending', ps: 'pending_review', pm: 'zelle', sh: 'pending' },
    { os: 'processing', sos: 'preparing', ps: 'confirmed', pm: 'stripe', sh: 'assigned' },
    { os: 'shipped', sos: 'shipped', ps: 'confirmed', pm: 'zelle', sh: 'out_for_delivery' },
    { os: 'delivered', sos: 'delivered', ps: 'confirmed', pm: 'manual_transfer', sh: 'delivered' },
    { os: 'completed', sos: 'delivered', ps: 'confirmed', pm: 'cod', sh: 'delivered' },
    { os: 'disputed', sos: 'disputed', ps: 'confirmed', pm: 'zelle', sh: 'delivered' },
  ];

  for (let i = 1; i <= 20; i++) {
    const cfg = stateCycle[(i - 1) % stateCycle.length];
    const prod = flagshipProducts[(i - 1) % flagshipProducts.length];
    const seller = sellers.find((s) => s.id === prod.sellerId) || sellers[0];
    const orderId = `o-${i}`;
    const orderNumber = `MRC-2026-${String(1040 + i)}`;
    const subtotal = prod.price;
    const shipCost = 4;
    const commAmount = Number((subtotal * seller.commissionRate).toFixed(2));
    const soId = `so-${i}`;
    const trackingCode = `TRK-CU-${String(88100 + i)}`;
    const createdAt = new Date(Date.now() - (22 - i) * 3600_000 * 12).toISOString();

    orders.push({
      id: orderId,
      orderNumber,
      buyerId: 'u-buyer',
      buyerName: 'Camila Rodríguez',
      status: cfg.os,
      subtotal,
      shippingTotal: shipCost,
      taxTotal: 0,
      discountTotal: 0,
      total: subtotal + shipCost,
      currency: 'USD',
      shippingAddress: { label: 'Casa Vedado', recipient: 'Camila Rodríguez', line1: 'Calle 23 #456 e/ H e I', city: 'La Habana', country: 'CU', phone: '+53 5 555 0100' },
      paymentMethod: cfg.pm,
      paymentStatus: cfg.ps,
      sellerOrders: [
        {
          id: soId,
          orderId,
          orderNumber,
          sellerId: seller.id,
          sellerName: seller.storeName,
          status: cfg.sos,
          subtotal,
          shippingTotal: shipCost,
          commissionRate: seller.commissionRate,
          commissionAmount: commAmount,
          payoutAmount: Number((subtotal - commAmount).toFixed(2)),
          currency: 'USD',
          escrowStatus: cfg.os === 'completed' ? 'released' : cfg.os === 'refunded' ? 'refunded' : 'held',
          escrowReleaseAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
          items: [{ id: `oi-${i}`, productId: prod.id, titleSnapshot: prod.title, priceSnapshot: prod.price, qty: 1, total: prod.price }],
          shipment: {
            id: `sh-${i}`,
            sellerOrderId: soId,
            carrier: 'Mercado Express',
            trackingCode,
            courierId: cfg.sh !== 'pending' ? 'u-courier' : undefined,
            courierName: cfg.sh !== 'pending' ? 'Yoel Martí' : undefined,
            status: cfg.sh,
            updatedAt: createdAt,
            events: [
              { status: 'pending', note: 'Orden registrada en plataforma', at: createdAt },
              ...(cfg.sh !== 'pending' ? [{ status: cfg.sh, note: cfg.sh === 'delivered' ? 'Entregado y firmado por receptor' : 'En ruta por Vedado / Plaza', at: createdAt }] : []),
            ],
          },
        },
      ],
      createdAt,
      updatedAt: createdAt,
    });

    payments.push({
      id: `pay-${i}`,
      orderId,
      orderNumber,
      buyerName: 'Camila Rodríguez',
      method: cfg.pm,
      provider: cfg.pm === 'cod' ? 'cod' : cfg.pm === 'stripe' ? 'stripe' : cfg.pm === 'paypal' ? 'paypal' : 'manual',
      providerRef: `REF-${202600 + i}`,
      amount: subtotal + shipCost,
      currency: 'USD',
      status: cfg.ps,
      receiptReference: cfg.pm === 'manual_transfer' ? `TM-${94810 + i}` : cfg.pm === 'zelle' ? `ZL-${77210 + i}` : undefined,
      receiptNote: cfg.ps === 'pending_review' ? 'Transferencia enviada desde cuenta verificada.' : undefined,
      confirmedBy: cfg.ps === 'confirmed' ? 'Laura Valdés' : undefined,
      confirmedAt: cfg.ps === 'confirmed' ? createdAt : undefined,
      createdAt,
    });
  }

  const reviews: Review[] = [
    {
      id: 'rev-1',
      productId: 'p-1',
      productTitle: flagshipProducts[0].title,
      sellerId: 's-1',
      orderId: 'o-5',
      buyerId: 'u-buyer',
      buyerName: 'Camila Rodríguez',
      rating: 5,
      title: 'Excelente respaldo para casa',
      body: 'Carga en menos de 4 horas con sol pleno y mantiene ventilador y router toda la noche sin problemas.',
      status: 'approved',
      reply: { body: 'Gracias Camila, nos alegra que te funcione tan bien. Estamos disponibles para cualquier consulta.', createdAt: '2026-12-18T14:00:00Z' },
      reported: false,
      createdAt: '2026-12-17T11:20:00Z',
    },
    {
      id: 'rev-2',
      productId: 'p-2',
      productTitle: flagshipProducts[1].title,
      sellerId: 's-2',
      orderId: 'o-6',
      buyerId: 'u-buyer',
      buyerName: 'Andrés Morales',
      rating: 5,
      title: 'Aroma increíble y recién tostado',
      body: 'Llegó sellado en 24 horas a Vedado. Muy buen cuerpo para cafetera italiana.',
      status: 'approved',
      reported: false,
      createdAt: '2026-12-19T09:10:00Z',
    },
    {
      id: 'rev-3',
      productId: 'p-3',
      productTitle: flagshipProducts[2].title,
      sellerId: 's-3',
      orderId: 'o-4',
      buyerId: 'u-buyer',
      buyerName: 'Daniela Cruz',
      rating: 4,
      title: 'Buen equipo, entrega puntual',
      body: 'Todo sellado en caja original, el powerbank carga muy rápido por USB-C.',
      status: 'pending',
      reported: false,
      createdAt: '2026-12-22T16:40:00Z',
    },
  ];

  const conversations: Conversation[] = [
    {
      id: 'conv-1',
      buyerId: 'u-buyer',
      buyerName: 'Camila Rodríguez',
      sellerId: 's-1',
      sellerName: 'SolHabana Energía',
      productId: 'p-1',
      productTitle: flagshipProducts[0].title,
      lastMessageAt: '2026-12-22T18:10:00Z',
      unreadCount: 1,
      messages: [
        { id: 'm-1', conversationId: 'conv-1', senderId: 'u-buyer', senderName: 'Camila Rodríguez', body: 'Hola, ¿tienen entrega hoy mismo en Vedado si pago con Zelle?', flagged: false, createdAt: '2026-12-22T18:02:00Z' },
        { id: 'm-2', conversationId: 'conv-1', senderId: 'u-seller', senderName: 'SolHabana Energía', body: 'Sí, apenas soporte confirme el comprobante despachamos en menos de 2 horas con mensajería.', flagged: false, createdAt: '2026-12-22T18:10:00Z' },
      ],
    },
  ];

  const disputes: Dispute[] = [
    {
      id: 'disp-1',
      orderId: 'o-7',
      orderNumber: 'MRC-2026-1047',
      sellerOrderId: 'so-7',
      sellerName: 'SolHabana Energía',
      openedBy: 'u-buyer',
      openedByName: 'Camila Rodríguez',
      reason: 'Accesorio faltante',
      description: 'La caja llegó sellada pero faltaba el cable adaptador MC4 del panel solar.',
      evidenceNote: 'Foto del contenido recibido adjunta al caso.',
      status: 'open',
      messages: [
        { id: 'dm-1', senderName: 'Camila Rodríguez', body: 'Agradezco si pueden enviarme el adaptador faltante o reembolsar parcialmente.', at: '2026-12-21T10:00:00Z' },
      ],
      createdAt: '2026-12-21T10:00:00Z',
    },
  ];

  const payouts: Payout[] = [
    { id: 'po-1', sellerId: 's-1', sellerName: 'SolHabana Energía', amount: 1420.5, currency: 'USD', method: 'Zelle', status: 'pending', periodLabel: 'Dic 1–15, 2026', createdAt: '2026-12-16T08:00:00Z' },
    { id: 'po-2', sellerId: 's-2', sellerName: 'Café Sierra Maestra', amount: 486.0, currency: 'USD', method: 'Transferencia Bancaria', status: 'approved', periodLabel: 'Dic 1–15, 2026', createdAt: '2026-12-16T08:00:00Z' },
    { id: 'po-3', sellerId: 's-3', sellerName: 'Vedado Tech Hub', amount: 912.25, currency: 'USD', method: 'Zelle', status: 'paid', periodLabel: 'Nov 16–30, 2026', reference: 'PY-88342', createdAt: '2026-12-01T08:00:00Z' },
  ];

  const notifications: NotificationItem[] = [
    { id: 'n-1', userId: 'u-buyer', type: 'order_shipped', title: 'Pedido en camino', body: 'Tu pedido MRC-2026-1044 está en ruta con Yoel Martí.', channel: 'in_app', read: false, createdAt: '2026-12-22T17:30:00Z' },
    { id: 'n-2', userId: 'u-support', type: 'payment_review', title: 'Comprobantes pendientes', body: 'Hay pagos manuales esperando revisión en la cola.', channel: 'in_app', read: false, createdAt: '2026-12-22T19:00:00Z' },
  ];

  const auditLogs: AuditLog[] = [
    { id: 'al-1', actorId: 'u-support', actorName: 'Laura Valdés', action: 'payment.confirmed', entity: 'payment', entityId: 'pay-3', meta: { amount: 253, method: 'stripe' }, createdAt: '2026-12-22T12:14:00Z' },
    { id: 'al-2', actorId: 'u-admin', actorName: 'Mateo Herrera', action: 'seller.verified', entity: 'seller', entityId: 's-1', meta: { store: 'SolHabana Energía' }, createdAt: '2026-12-20T09:42:00Z' },
  ];

  const countryConfigs: CountryConfig[] = [
    { country: 'CU', name: 'Cuba', currency: 'USD', locale: 'es', paymentMethods: ['manual_transfer', 'zelle', 'cod'], taxRate: 0 },
    { country: 'US', name: 'Estados Unidos', currency: 'USD', locale: 'en', paymentMethods: ['stripe', 'paypal', 'zelle'], taxRate: 0.07 },
    { country: 'ES', name: 'España', currency: 'EUR', locale: 'es', paymentMethods: ['stripe', 'paypal', 'manual_transfer'], taxRate: 0.21 },
  ];

  const exchangeRates: ExchangeRates = {
    USD_CUP: 325,
    USD_EUR: 0.92,
    EUR_USD: 1.087,
    updatedAt: '2026-12-23T00:00:00Z',
  };

  const affiliateStats: Record<string, AffiliateStats> = {
    CAMILA10: {
      code: 'CAMILA10',
      commissionRate: 0.03,
      clicks: 312,
      conversions: 19,
      totalEarned: 148.6,
      pendingBalance: 42.3,
      referrals: [
        { id: 'ar-1', orderNumber: 'MRC-2026-1044', amount: 249, commission: 7.47, status: 'approved', at: '2026-12-21T15:00:00Z' },
        { id: 'ar-2', orderNumber: 'MRC-2026-1041', amount: 385, commission: 11.55, status: 'pending', at: '2026-12-22T10:30:00Z' },
      ],
    },
  };

  return {
    users,
    categories,
    sellers,
    products,
    shippingMethods,
    coupons,
    orders,
    payments,
    reviews,
    conversations,
    disputes,
    payouts,
    notifications,
    auditLogs,
    countryConfigs,
    exchangeRates,
    affiliateStats,
  };
}

export const DEMO_ROLE_USERS: Record<Role, string> = {
  buyer: 'u-buyer',
  seller: 'u-seller',
  courier: 'u-courier',
  support: 'u-support',
  moderator: 'u-support',
  admin: 'u-admin',
  affiliate: 'u-buyer',
};
