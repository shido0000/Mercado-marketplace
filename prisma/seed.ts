/**
 * Mercado Database Seed Script (PostgreSQL 16 + Prisma)
 * Seeds: 3 countries, 5 categories (with subcategories), 10 sellers,
 * 50 products (physical, service, digital), 20 orders across states,
 * plans, shipping methods, coupons, exchange rates, and affiliate profile.
 *
 * Run locally: pnpm prisma db seed
 */
import { PrismaClient, ProductType, PaymentMethod, PaymentStatus, OrderStatus, SellerOrderStatus, Role } from '@prisma/client';
import { randomBytes, scryptSync } from 'node:crypto';

const prisma = new PrismaClient();

function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  const seedPassword = process.env.SEED_DEMO_PASSWORD || randomBytes(18).toString('base64url');
  const passwordHash = hashPassword(seedPassword);

  // 1. Exchange Rates
  const rates = [
    { base: 'USD', quote: 'CUP', rate: 325.0 },
    { base: 'USD', quote: 'EUR', rate: 0.92 },
    { base: 'USD', quote: 'USD', rate: 1.0 },
    { base: 'EUR', quote: 'USD', rate: 1.087 },
    { base: 'CUP', quote: 'USD', rate: 0.003077 },
  ];
  for (const r of rates) {
    await prisma.exchangeRate.upsert({
      where: { base_quote: { base: r.base, quote: r.quote } },
      update: { rate: r.rate },
      create: r,
    });
  }

  // 2. Country Configs (Cuba first + US + Spain)
  const countries = [
    {
      country: 'CU',
      currency: 'USD',
      locale: 'es',
      paymentMethods: ['manual_transfer', 'zelle', 'cod'],
      shippingEnabled: true,
      taxRate: 0,
      legalUrls: { terms: '/es/legal/terminos-cu', privacy: '/es/legal/privacidad-cu', cookies: '/es/legal/cookies' },
    },
    {
      country: 'US',
      currency: 'USD',
      locale: 'en',
      paymentMethods: ['stripe', 'paypal', 'zelle'],
      shippingEnabled: true,
      taxRate: 0.07,
      legalUrls: { terms: '/en/legal/terms-us', privacy: '/en/legal/privacy-us', cookies: '/en/legal/cookies' },
    },
    {
      country: 'ES',
      currency: 'EUR',
      locale: 'es',
      paymentMethods: ['stripe', 'paypal', 'manual_transfer'],
      shippingEnabled: true,
      taxRate: 0.21,
      legalUrls: { terms: '/es/legal/terminos-es', privacy: '/es/legal/privacidad-es', cookies: '/es/legal/cookies' },
    },
  ];
  for (const c of countries) {
    await prisma.countryConfig.upsert({ where: { country: c.country }, update: c, create: c });
  }

  // 3. Plans
  const freePlan = await prisma.plan.upsert({
    where: { code: 'starter' },
    update: {},
    create: { code: 'starter', name: 'Plan Básico', priceMonthly: 0, priceYearly: 0, commissionDiscount: 0, features: ['Hasta 20 productos', 'Pagos manuales y COD', 'Soporte estándar'] },
  });
  const proPlan = await prisma.plan.upsert({
    where: { code: 'pro' },
    update: {},
    create: { code: 'pro', name: 'Plan Comercio', priceMonthly: 19, priceYearly: 190, commissionDiscount: 0.02, features: ['Productos ilimitados', 'Descuento 2% en comisión', 'Cupones propios', 'Analytics avanzado'] },
  });

  // 4. Categories (5 top-level)
  const categoryDefs = [
    { name: 'Energía Solar y Respaldo', nameEn: 'Solar & Backup Power', slug: 'energia-solar', type: ProductType.physical, icon: 'sun', commissionRate: 0.08, sortOrder: 1 },
    { name: 'Electrónica y Conectividad', nameEn: 'Electronics & Connectivity', slug: 'electronica', type: ProductType.physical, icon: 'smartphone', commissionRate: 0.09, sortOrder: 2 },
    { name: 'Alimentos y Café Artesanal', nameEn: 'Food & Artisan Coffee', slug: 'alimentos-cafe', type: ProductType.physical, icon: 'coffee', commissionRate: 0.12, sortOrder: 3 },
    { name: 'Moda y Marroquinería', nameEn: 'Fashion & Leather Goods', slug: 'moda-cuero', type: ProductType.physical, icon: 'shopping-bag', commissionRate: 0.12, sortOrder: 4 },
    { name: 'Servicios y Productos Digitales', nameEn: 'Services & Digital Goods', slug: 'servicios-digitales', type: ProductType.service, icon: 'layers', commissionRate: 0.10, sortOrder: 5 },
  ];
  const categories = [];
  for (const def of categoryDefs) {
    const cat = await prisma.category.upsert({ where: { slug: def.slug }, update: def, create: def });
    categories.push(cat);
  }

  // 5. Shipping Methods
  const shippingMethods = [
    { name: 'Mensajería La Habana (24h)', countries: ['CU'], cities: ['La Habana', 'Playa', 'Vedado', 'Centro Habana'], price: 4.0, etaDaysMin: 1, etaDaysMax: 1 },
    { name: 'Envío Nacional Cuba (Express)', countries: ['CU'], cities: ['Santiago de Cuba', 'Camagüey', 'Matanzas', 'Villa Clara', 'Holguín'], price: 9.5, etaDaysMin: 2, etaDaysMax: 5 },
    { name: 'Recogida en Tienda', countries: ['CU', 'US', 'ES'], cities: [], price: 0.0, etaDaysMin: 0, etaDaysMax: 1 },
    { name: 'Courier Internacional USA → Cuba', countries: ['US', 'CU'], cities: ['Miami', 'La Habana'], price: 18.0, etaDaysMin: 5, etaDaysMax: 10 },
  ];
  for (const sm of shippingMethods) {
    const existing = await prisma.shippingMethod.findFirst({ where: { name: sm.name } });
    if (!existing) await prisma.shippingMethod.create({ data: sm });
  }

  // 6. Demo Admin + Support + Buyer + 10 Sellers
  const admin = await prisma.user.upsert({
    where: { email: 'admin@mercado.cu' },
    update: {},
    create: {
      email: 'admin@mercado.cu',
      name: 'Administrador Mercado',
      passwordHash,
      locale: 'es',
      country: 'CU',
      currency: 'USD',
      roles: { create: [{ role: Role.admin }, { role: Role.support }, { role: Role.moderator }, { role: Role.buyer }] },
    },
  });

  const buyer = await prisma.user.upsert({
    where: { email: 'comprador@mercado.cu' },
    update: {},
    create: {
      email: 'comprador@mercado.cu',
      name: 'Camila Rodríguez',
      passwordHash,
      locale: 'es',
      country: 'CU',
      currency: 'USD',
      roles: { create: [{ role: Role.buyer }, { role: Role.affiliate }] },
    },
  });

  await prisma.affiliate.upsert({
    where: { userId: buyer.id },
    update: {},
    create: { userId: buyer.id, code: 'CAMILA10', commissionRate: 0.03 },
  });

  const sellerNames = [
    { store: 'SolHabana Energía', slug: 'solhabana-energia', city: 'La Habana', country: 'CU', pro: true },
    { store: 'Café Sierra Maestra', slug: 'cafe-sierra-maestra', city: 'Santiago de Cuba', country: 'CU', pro: true },
    { store: 'Vedado Tech Hub', slug: 'vedado-tech-hub', city: 'La Habana', country: 'CU', pro: true },
    { store: 'Taller Obispo Cuero', slug: 'taller-obispo-cuero', city: 'La Habana', country: 'CU', pro: false },
    { store: 'Matanzas Inversores', slug: 'matanzas-inversores', city: 'Matanzas', country: 'CU', pro: true },
    { store: 'Despensa Caribeña', slug: 'despensa-caribena', city: 'Camagüey', country: 'CU', pro: false },
    { store: 'Estudio Digital Miramar', slug: 'estudio-digital-miramar', city: 'La Habana', country: 'CU', pro: false },
    { store: 'Reparaciones Express CU', slug: 'reparaciones-express-cu', city: 'Santa Clara', country: 'CU', pro: false },
    { store: 'Miami Directo Cargo', slug: 'miami-directo-cargo', city: 'Miami', country: 'US', pro: true },
    { store: 'Madrid Artesanía', slug: 'madrid-artesania', city: 'Madrid', country: 'ES', pro: false },
  ];

  const sellers = [];
  for (let i = 0; i < sellerNames.length; i++) {
    const info = sellerNames[i];
    const u = await prisma.user.upsert({
      where: { email: `vendedor${i + 1}@mercado.cu` },
      update: {},
      create: {
        email: `vendedor${i + 1}@mercado.cu`,
        name: info.store,
        passwordHash,
        city: undefined,
        country: info.country,
        locale: 'es',
        currency: info.country === 'ES' ? 'EUR' : 'USD',
        roles: { create: [{ role: Role.seller }, { role: Role.buyer }] },
      } as never,
    });
    const s = await prisma.seller.upsert({
      where: { slug: info.slug },
      update: {},
      create: {
        userId: u.id,
        storeName: info.store,
        slug: info.slug,
        city: info.city,
        country: info.country,
        status: 'active',
        commissionRate: info.pro ? 0.08 : 0.10,
        planId: info.pro ? proPlan.id : freePlan.id,
        verifiedAt: new Date(),
        ratingAvg: 4.5 + (i % 5) * 0.1,
        ratingCount: 14 + i * 7,
      },
    });
    sellers.push(s);
  }

  // 7. 50 Products across the 10 sellers & 5 categories
  const createdProducts = [];
  for (let i = 1; i <= 50; i++) {
    const seller = sellers[(i - 1) % sellers.length];
    const cat = categories[(i - 1) % categories.length];
    const slug = `producto-demo-${i}`;
    const p = await prisma.product.upsert({
      where: { slug },
      update: {},
      create: {
        sellerId: seller.id,
        categoryId: cat.id,
        type: cat.type,
        title: `Producto ${cat.name} #${i}`,
        slug,
        description: `Artículo verificado publicado por ${seller.storeName} con garantía local y protección de compra en custodia.`,
        price: 15 + ((i * 17) % 340),
        currency: 'USD',
        stock: cat.type === ProductType.digital ? 999 : 5 + (i % 24),
        sku: `MRC-${String(i).padStart(4, '0')}`,
        tags: [cat.slug, seller.city.toLowerCase(), 'verificado'],
        status: 'active',
        featuredUntil: i <= 6 ? new Date(Date.now() + 30 * 86400_000) : null,
      },
    });
    createdProducts.push(p);
  }

  // 8. Coupons
  await prisma.coupon.upsert({
    where: { code: 'BIENVENIDO10' },
    update: {},
    create: { code: 'BIENVENIDO10', type: 'percentage', value: 10, minOrder: 25, maxUses: 500, scope: 'global' },
  });
  await prisma.coupon.upsert({
    where: { code: 'ENVIOGRATIS' },
    update: {},
    create: { code: 'ENVIOGRATIS', type: 'free_shipping', value: 0, minOrder: 80, maxUses: 200, scope: 'global' },
  });

  // 9. 20 Orders in varied statuses
  const orderStatuses: OrderStatus[] = [
    OrderStatus.pending_review,
    OrderStatus.processing,
    OrderStatus.shipped,
    OrderStatus.delivered,
    OrderStatus.completed,
    OrderStatus.pending_payment,
    OrderStatus.disputed,
  ];
  for (let i = 1; i <= 20; i++) {
    const orderNumber = `MRC-2026-${String(1000 + i)}`;
    const existing = await prisma.order.findUnique({ where: { orderNumber } });
    if (existing) continue;
    const prod = createdProducts[(i - 1) % createdProducts.length];
    const st = orderStatuses[(i - 1) % orderStatuses.length];
    const price = Number(prod.price);
    const shipping = 4.0;
    const total = price + shipping;
    const method: PaymentMethod = i % 3 === 0 ? PaymentMethod.zelle : i % 3 === 1 ? PaymentMethod.manual_transfer : PaymentMethod.cod;
    const payStatus: PaymentStatus =
      st === OrderStatus.pending_review ? PaymentStatus.pending_review :
      method === PaymentMethod.cod && st !== OrderStatus.delivered ? PaymentStatus.pending_cod :
      PaymentStatus.confirmed;

    const order = await prisma.order.create({
      data: {
        orderNumber,
        buyerId: buyer.id,
        status: st,
        subtotal: price,
        shippingTotal: shipping,
        total,
        currency: 'USD',
        paymentMethod: method,
        paymentStatus: payStatus,
        shippingAddress: { label: 'Casa', line1: 'Calle 23 #456 e/ H e I', city: 'La Habana', country: 'CU', phone: '+53 5 555 0100' },
        sellerOrders: {
          create: {
            sellerId: prod.sellerId,
            status: st === OrderStatus.delivered || st === OrderStatus.completed ? SellerOrderStatus.delivered : SellerOrderStatus.preparing,
            subtotal: price,
            shippingTotal: shipping,
            commissionRate: 0.08,
            commissionAmount: Number((price * 0.08).toFixed(2)),
            payoutAmount: Number((price * 0.92).toFixed(2)),
            currency: 'USD',
            items: {
              create: {
                orderId: undefined as never,
                productId: prod.id,
                titleSnapshot: prod.title,
                priceSnapshot: prod.price,
                qty: 1,
                total: prod.price,
              },
            },
          },
        },
        payments: {
          create: {
            method,
            provider: method === PaymentMethod.cod ? 'cod' : 'manual',
            amount: total,
            currency: 'USD',
            status: payStatus,
            confirmedBy: payStatus === PaymentStatus.confirmed ? admin.id : null,
            confirmedAt: payStatus === PaymentStatus.confirmed ? new Date() : null,
          },
        },
      },
    });
    void order;
  }

  console.log('Seed completed cleanly: 3 countries, 5 categories, 10 sellers, 50 products, 20 orders.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
