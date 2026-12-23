export type Role = 'buyer' | 'seller' | 'courier' | 'support' | 'moderator' | 'admin' | 'affiliate';
export type ProductType = 'physical' | 'service' | 'digital';
export type Currency = 'USD' | 'CUP' | 'EUR';
export type Locale = 'es' | 'en';
export type PaymentMethod = 'stripe' | 'paypal' | 'manual_transfer' | 'zelle' | 'cod';
export type PaymentStatus =
  | 'pending'
  | 'pending_review'
  | 'pending_cod'
  | 'confirmed'
  | 'rejected'
  | 'refunded'
  | 'partially_refunded';

export type OrderStatus =
  | 'pending_payment'
  | 'pending_review'
  | 'processing'
  | 'partially_shipped'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'disputed';

export type SellerOrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'
  | 'disputed';

export type ShipmentStatus =
  | 'pending'
  | 'assigned'
  | 'picked_up'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'failed';

export type DisputeStatus =
  | 'open'
  | 'under_review'
  | 'resolved_buyer'
  | 'resolved_seller'
  | 'resolved_partial'
  | 'closed';

export interface UserPublic {
  id: string;
  email: string;
  name: string;
  locale: Locale;
  country: string;
  currency: Currency;
  roles: Role[];
  status: 'active' | 'suspended';
  twoFactorEnabled: boolean;
  sellerId?: string;
  affiliateCode?: string;
  createdAt: string;
}

export interface Category {
  id: string;
  parentId: string | null;
  name: string;
  nameEn: string;
  slug: string;
  type: ProductType;
  icon: string;
  commissionRate: number;
  sortOrder: number;
}

export interface Seller {
  id: string;
  userId: string;
  storeName: string;
  slug: string;
  description: string;
  city: string;
  country: string;
  status: 'pending' | 'active' | 'suspended' | 'rejected';
  commissionRate: number;
  planCode: 'starter' | 'pro';
  ratingAvg: number;
  ratingCount: number;
  acceptsCod: boolean;
  verified: boolean;
  responseTimeMin: number;
  returnsPolicy: string;
  shippingPolicy: string;
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: number;
  prices?: Partial<Record<Currency, number>>;
  stock: number;
}

export interface Product {
  id: string;
  sellerId: string;
  categoryId: string;
  type: ProductType;
  title: string;
  titleEn: string;
  slug: string;
  description: string;
  descriptionEn: string;
  price: number;
  currency: Currency;
  prices: Partial<Record<Currency, number>>;
  stock: number;
  sku: string;
  condition: 'new' | 'refurbished' | 'handmade';
  imageUrl?: string;
  accentHue: string;
  tags: string[];
  status: 'active' | 'pending_review' | 'paused' | 'rejected';
  ratingAvg: number;
  ratingCount: number;
  featured: boolean;
  variants: ProductVariant[];
  durationMinutes?: number;
  serviceLocation?: string;
  createdAt: string;
}

export interface ShippingMethod {
  id: string;
  name: string;
  nameEn: string;
  countries: string[];
  cities: string[];
  price: number;
  currency: Currency;
  etaDaysMin: number;
  etaDaysMax: number;
  isActive: boolean;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  qty: number;
  priceSnapshot: number;
  pricesSnapshot?: Partial<Record<Currency, number>>;
  titleSnapshot: string;
  sellerId: string;
  sellerName: string;
  imageUrl?: string;
}

export interface ShippingAddress {
  label: string;
  recipient: string;
  line1: string;
  city: string;
  state?: string;
  country: string;
  phone: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId?: string;
  titleSnapshot: string;
  priceSnapshot: number;
  qty: number;
  total: number;
}

export interface Shipment {
  id: string;
  sellerOrderId: string;
  carrier: string;
  trackingCode: string;
  courierId?: string;
  courierName?: string;
  status: ShipmentStatus;
  shippedAt?: string;
  deliveredAt?: string;
  updatedAt: string;
  events: { status: ShipmentStatus; note: string; at: string }[];
}

export interface SellerOrder {
  id: string;
  orderId: string;
  orderNumber: string;
  sellerId: string;
  sellerName: string;
  status: SellerOrderStatus;
  subtotal: number;
  shippingTotal: number;
  commissionRate: number;
  commissionAmount: number;
  payoutAmount: number;
  currency: Currency;
  escrowStatus: 'held' | 'released' | 'refunded';
  escrowReleaseAt?: string;
  items: OrderItem[];
  shipment: Shipment;
}

export interface Payment {
  id: string;
  orderId: string;
  orderNumber: string;
  buyerName: string;
  method: PaymentMethod;
  provider: string;
  providerRef?: string;
  amount: number;
  currency: Currency;
  status: PaymentStatus;
  receiptNote?: string;
  receiptReference?: string;
  confirmedBy?: string;
  confirmedAt?: string;
  notes?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  status: OrderStatus;
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  discountTotal: number;
  total: number;
  currency: Currency;
  shippingAddress: ShippingAddress;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  couponCode?: string;
  affiliateCode?: string;
  notes?: string;
  sellerOrders: SellerOrder[];
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed' | 'free_shipping';
  value: number;
  minOrder: number;
  maxUses: number;
  usedCount: number;
  sellerId: string | null;
  scope: 'global' | 'seller';
  isActive: boolean;
}

export interface Review {
  id: string;
  productId: string;
  productTitle: string;
  sellerId: string;
  orderId: string;
  buyerId: string;
  buyerName: string;
  rating: number;
  title: string;
  body: string;
  status: 'pending' | 'approved' | 'rejected';
  reply?: { body: string; createdAt: string };
  reported: boolean;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  flagged: boolean;
  warning?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  productId?: string;
  productTitle?: string;
  lastMessageAt: string;
  unreadCount: number;
  messages: Message[];
}

export interface Dispute {
  id: string;
  orderId: string;
  orderNumber: string;
  sellerOrderId: string;
  sellerName: string;
  openedBy: string;
  openedByName: string;
  reason: string;
  description: string;
  evidenceNote?: string;
  status: DisputeStatus;
  resolution?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  messages: { id: string; senderName: string; body: string; at: string }[];
  createdAt: string;
}

export interface Payout {
  id: string;
  sellerId: string;
  sellerName: string;
  amount: number;
  currency: Currency;
  method: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  periodLabel: string;
  reference?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp';
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entity: string;
  entityId: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface CountryConfig {
  country: string;
  name: string;
  currency: Currency;
  locale: Locale;
  paymentMethods: PaymentMethod[];
  taxRate: number;
}

export interface ExchangeRates {
  USD_CUP: number;
  USD_EUR: number;
  EUR_USD: number;
  updatedAt: string;
}

export interface AffiliateStats {
  code: string;
  commissionRate: number;
  clicks: number;
  conversions: number;
  totalEarned: number;
  pendingBalance: number;
  referrals: { id: string; orderNumber: string; amount: number; commission: number; status: string; at: string }[];
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}
