import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Eye, Pause, Pencil, Play, Search, Trash2, X } from 'lucide-react';
import { apiFetch, getApiToken } from '../lib/api';
import {
  formatCurrencyAmount,
  formatDateShort,
  formatMoney,
  paymentMethodLabel,
  statusLabel,
  statusTone,
} from '../lib/formatters';
import type {
  AffiliateStats,
  AuditLog,
  Category,
  Currency,
  Dispute,
  ExchangeRates,
  Locale,
  Payment,
  Payout,
  Product,
  Review,
  SellerOrder,
  Shipment,
  UserPublic,
} from '../types/mercado';
import { ProductVisual } from './ProductVisual';

type Tab = 'seller' | 'courier' | 'payments' | 'moderation' | 'disputes' | 'admin' | 'affiliate';

interface Props {
  user: UserPublic | null;
  categories: Category[];
  locale: Locale;
  currency: Currency;
  rates: ExchangeRates;
  onRequireAuth: () => void;
  onOpenSellerOnboarding: () => void;
  onViewProduct: (slug: string) => void;
  onRatesUpdated: (r: ExchangeRates) => void;
  onCatalogChanged: () => void;
}

export function RolePanel({
  user,
  categories,
  locale,
  currency,
  rates,
  onRequireAuth,
  onOpenSellerOnboarding,
  onViewProduct,
  onRatesUpdated,
  onCatalogChanged,
}: Props) {
  const defaultTab: Tab = user?.roles.includes('admin')
    ? 'admin'
    : user?.roles.includes('support')
      ? 'payments'
      : user?.roles.includes('seller')
        ? 'seller'
        : user?.roles.includes('courier')
          ? 'courier'
          : 'affiliate';

  const [tab, setTab] = useState<Tab>(defaultTab);
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');

  // Data slices
  const [sellerData, setSellerData] = useState<{
    seller?: { storeName: string; city: string; planCode: string };
    stats: { totalSales: number; orderCount: number; commissions: number; netPayout: number; lowStockCount: number; avgTicket: number; conversionRate: number };
    chart: { day: string; sales: number; orders: number }[];
    products: Product[];
    sellerOrders: SellerOrder[];
    lowStock: Product[];
  } | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [modReviews, setModReviews] = useState<Review[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [courierItems, setCourierItems] = useState<Array<{ orderNumber: string; buyerName: string; address: string; phone: string; sellerName: string; shipment: Shipment; codAmount: number }>>([]);
  const [adminData, setAdminData] = useState<{
    users: UserPublic[];
    payouts: Payout[];
    auditLogs: AuditLog[];
    metrics: { totalUsers: number; activeSellers: number; totalProducts: number; pendingManualPayments: number; openDisputes: number; pendingReviews: number; gmv: number };
  } | null>(null);
  const [affiliate, setAffiliate] = useState<AffiliateStats | null>(null);

  // Seller: create product form (with explicit per-currency prices)
  const [newTitle, setNewTitle] = useState('');
  const [newUsd, setNewUsd] = useState('');
  const [newCup, setNewCup] = useState('');
  const [newEur, setNewEur] = useState('');
  const [newStock, setNewStock] = useState('10');
  const [newType, setNewType] = useState<'physical' | 'service' | 'digital'>('physical');
  const [newCat, setNewCat] = useState(categories[0]?.id || 'c-solar');
  const [newDesc, setNewDesc] = useState('');

  // Seller: catalog management (search, edit modal, delete confirmation)
  const [sellerSearch, setSellerSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCat, setEditCat] = useState('c-solar');
  const [editType, setEditType] = useState<'physical' | 'service' | 'digital'>('physical');
  const [editUsd, setEditUsd] = useState('');
  const [editCup, setEditCup] = useState('');
  const [editEur, setEditEur] = useState('');
  const [editStock, setEditStock] = useState('0');
  const [editStatus, setEditStatus] = useState<'active' | 'paused'>('active');
  const [editDesc, setEditDesc] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Admin reference rate
  const [cupRateInput, setCupRateInput] = useState(String(rates.USD_CUP));

  useEffect(() => {
    setTab(defaultTab);
  }, [user?.id, defaultTab]);

  async function loadTab(active: Tab) {
    if (!user) return;
    try {
      if (active === 'seller' && user.roles.some((r) => ['seller', 'admin'].includes(r))) {
        const d = await apiFetch<NonNullable<typeof sellerData>>('/api/v1/seller/dashboard');
        setSellerData(d);
      } else if (active === 'payments' && user.roles.some((r) => ['support', 'admin'].includes(r))) {
        const d = await apiFetch<{ items: Payment[] }>('/api/v1/admin/payments/manual');
        setPayments(d.items);
      } else if (active === 'moderation' && user.roles.some((r) => ['moderator', 'support', 'admin'].includes(r))) {
        const d = await apiFetch<{ reviews: Review[] }>('/api/v1/admin/moderation');
        setModReviews(d.reviews);
      } else if (active === 'disputes') {
        const d = await apiFetch<{ items: Dispute[] }>('/api/v1/disputes');
        setDisputes(d.items);
      } else if (active === 'courier' && user.roles.some((r) => ['courier', 'admin'].includes(r))) {
        const d = await apiFetch<{ items: typeof courierItems }>('/api/v1/courier/assignments');
        setCourierItems(d.items);
      } else if (active === 'admin' && user.roles.some((r) => ['admin', 'support', 'moderator'].includes(r))) {
        const d = await apiFetch<NonNullable<typeof adminData>>('/api/v1/admin/overview');
        setAdminData(d);
      } else if (active === 'affiliate') {
        const d = await apiFetch<{ stats: AffiliateStats }>('/api/v1/affiliate/me');
        setAffiliate(d.stats);
      }
    } catch {
      // handled silently when user lacks specific role
    }
  }

  useEffect(() => {
    loadTab(tab);
  }, [tab, user?.id]);

  const filteredSellerProducts = useMemo(() => {
    const list = sellerData?.products || [];
    return list.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (sellerSearch.trim()) {
        const q = sellerSearch.toLowerCase();
        return p.title.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      }
      return true;
    });
  }, [sellerData?.products, sellerSearch, statusFilter]);

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {locale === 'es' ? 'Panel operativo por rol' : 'Role-based operations console'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {locale === 'es'
            ? 'Inicia sesión como vendedor, soporte, mensajero, afiliado o administrador para gestionar operaciones.'
            : 'Sign in as seller, support, courier, affiliate, or admin to manage operations.'}
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          {locale === 'es' ? 'Entrar' : 'Sign in'}
        </button>
      </div>
    );
  }

  const allTabs: Array<{ id: Tab; label: string; allowed: boolean }> = [
    { id: 'admin', label: locale === 'es' ? 'Administración' : 'Admin', allowed: user.roles.includes('admin') },
    { id: 'seller', label: locale === 'es' ? 'Mi Tienda' : 'My Store', allowed: user.roles.some((r) => ['seller', 'admin'].includes(r)) },
    { id: 'payments', label: locale === 'es' ? 'Pagos manuales' : 'Manual payments', allowed: user.roles.some((r) => ['support', 'admin'].includes(r)) },
    { id: 'moderation', label: locale === 'es' ? 'Moderación' : 'Moderation', allowed: user.roles.some((r) => ['moderator', 'support', 'admin'].includes(r)) },
    { id: 'disputes', label: locale === 'es' ? 'Disputas' : 'Disputes', allowed: true },
    { id: 'courier', label: locale === 'es' ? 'Mensajería' : 'Courier', allowed: user.roles.some((r) => ['courier', 'admin'].includes(r)) },
    { id: 'affiliate', label: locale === 'es' ? 'Afiliados' : 'Affiliates', allowed: true },
  ];
  const tabs = allTabs.filter((item) => item.allowed);

  function buildPricesPayload(usdStr: string, cupStr: string, eurStr: string) {
    const prices: Partial<Record<Currency, number>> = {};
    const u = Number(usdStr);
    const c = Number(cupStr);
    const e = Number(eurStr);
    if (usdStr.trim() && !Number.isNaN(u) && u > 0) prices.USD = Number(u.toFixed(2));
    if (cupStr.trim() && !Number.isNaN(c) && c > 0) prices.CUP = Math.round(c);
    if (eurStr.trim() && !Number.isNaN(e) && e > 0) prices.EUR = Number(e.toFixed(2));
    return prices;
  }

  async function handlePaymentAction(id: string, action: 'confirm' | 'reject') {
    await apiFetch(`/api/v1/payments/manual/${id}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ note: action === 'confirm' ? 'Verificado en extracto bancario.' : 'Referencia no encontrada.' }),
    });
    setNotice(action === 'confirm' ? 'Pago confirmado y orden pasada a preparación.' : 'Pago rechazado y auditado.');
    loadTab('payments');
  }

  async function handleModeration(id: string, action: 'approve' | 'reject') {
    await apiFetch(`/api/v1/admin/moderation/reviews/${id}`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    setNotice(action === 'approve' ? 'Reseña aprobada.' : 'Reseña rechazada.');
    loadTab('moderation');
  }

  async function handleResolveDispute(id: string, status: 'resolved_buyer' | 'resolved_seller') {
    await apiFetch(`/api/v1/disputes/${id}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolution: status === 'resolved_buyer' ? 'Reembolso aprobado al comprador.' : 'Fondos liberados al vendedor.' }),
    });
    setNotice('Disputa resuelta y registrada en audit_logs.');
    loadTab('disputes');
  }

  async function handleCourierStatus(shipmentId: string, status: 'in_transit' | 'delivered') {
    await apiFetch(`/api/v1/shipments/${shipmentId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note: status === 'delivered' ? 'Entregado al destinatario' : 'En ruta de reparto' }),
    });
    setNotice(`Envío actualizado a ${statusLabel(status, locale)}.`);
    loadTab('courier');
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const prices = buildPricesPayload(newUsd, newCup, newEur);
    if (Object.keys(prices).length === 0) {
      setFormError(
        locale === 'es'
          ? 'Define el precio de tu tienda en al menos una moneda (USD, CUP o EUR).'
          : 'Set a store price in at least one currency (USD, CUP, or EUR).'
      );
      return;
    }
    try {
      await apiFetch('/api/v1/seller/products', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          categoryId: newCat,
          type: newType,
          prices,
          stock: Number(newStock),
          description: newDesc,
        }),
      });
      setNewTitle('');
      setNewUsd('');
      setNewCup('');
      setNewEur('');
      setNewDesc('');
      setNotice(locale === 'es' ? 'Producto publicado en el catálogo.' : 'Listing published to catalog.');
      loadTab('seller');
      onCatalogChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo publicar el producto.');
    }
  }

  function openEditModal(p: Product) {
    setEditingProduct(p);
    setEditTitle(p.title);
    setEditCat(p.categoryId);
    setEditType(p.type);
    setEditUsd(p.prices?.USD ? String(p.prices.USD) : '');
    setEditCup(p.prices?.CUP ? String(p.prices.CUP) : '');
    setEditEur(p.prices?.EUR ? String(p.prices.EUR) : '');
    setEditStock(String(p.stock));
    setEditStatus(p.status === 'paused' ? 'paused' : 'active');
    setEditDesc(p.description);
    setFormError('');
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;
    setFormError('');
    const prices = buildPricesPayload(editUsd, editCup, editEur);
    if (Object.keys(prices).length === 0) {
      setFormError(locale === 'es' ? 'Define al menos un precio válido (USD, CUP o EUR).' : 'Provide at least one valid price.');
      return;
    }
    setEditSaving(true);
    try {
      await apiFetch(`/api/v1/seller/products/${editingProduct.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          categoryId: editCat,
          type: editType,
          prices,
          stock: Number(editStock),
          status: editStatus,
          description: editDesc,
        }),
      });
      setEditingProduct(null);
      setNotice(locale === 'es' ? 'Producto actualizado correctamente.' : 'Product updated.');
      loadTab('seller');
      onCatalogChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al guardar cambios.');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleToggleStatus(p: Product) {
    const nextStatus = p.status === 'paused' ? 'active' : 'paused';
    await apiFetch(`/api/v1/seller/products/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    setNotice(
      nextStatus === 'paused'
        ? locale === 'es' ? `"${p.title}" pausado en el catálogo.` : `"${p.title}" paused.`
        : locale === 'es' ? `"${p.title}" reactivado en el catálogo.` : `"${p.title}" reactivated.`
    );
    loadTab('seller');
    onCatalogChanged();
  }

  async function handleDeleteProduct(id: string) {
    await apiFetch(`/api/v1/seller/products/${id}`, { method: 'DELETE' });
    setConfirmDeleteId(null);
    setNotice(locale === 'es' ? 'Producto eliminado de tu tienda.' : 'Product removed from your store.');
    loadTab('seller');
    onCatalogChanged();
  }

  async function handleApprovePayout(id: string) {
    await apiFetch(`/api/v1/admin/payouts/${id}/approve`, { method: 'POST' });
    setNotice('Estado del payout actualizado.');
    loadTab('admin');
  }

  async function handleDownloadCsv() {
    const res = await fetch('/api/v1/admin/payouts/export', {
      headers: { Authorization: `Bearer ${getApiToken() || ''}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mercado-payouts.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleUpdateRate(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<{ exchangeRates: ExchangeRates }>('/api/v1/admin/exchange-rate', {
      method: 'PATCH',
      body: JSON.stringify({ USD_CUP: Number(cupRateInput) }),
    });
    onRatesUpdated(res.exchangeRates);
    setNotice(`Tasa de referencia actualizada: 1 USD = ${res.exchangeRates.USD_CUP} CUP`);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {locale === 'es' ? 'Panel operativo' : 'Operations console'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {user.name} · {user.roles.join(', ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { setTab(item.id); setNotice(''); }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div role="status" aria-live="polite" className="mt-4 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {!user.sellerId && (
        <div className="mt-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {locale === 'es' ? '¿Quieres vender tus productos o servicios?' : 'Want to sell your products or services?'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {locale === 'es'
                ? 'Crea tu tienda en 3 pasos, define tus precios por moneda y empieza a publicar hoy.'
                : 'Set up your store in 3 steps, set prices per currency, and start listing today.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSellerOnboarding}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {locale === 'es' ? 'Crear mi tienda' : 'Create my store'}
          </button>
        </div>
      )}

      {/* SELLER PANEL */}
      {tab === 'seller' && sellerData && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: locale === 'es' ? 'Ventas brutas' : 'Gross sales', value: formatMoney(sellerData.stats.totalSales, currency, rates) },
              { label: locale === 'es' ? 'Pedidos' : 'Orders', value: String(sellerData.stats.orderCount) },
              { label: locale === 'es' ? 'Comisiones' : 'Fees', value: formatMoney(sellerData.stats.commissions, currency, rates) },
              { label: locale === 'es' ? 'Pago neto' : 'Net payout', value: formatMoney(sellerData.stats.netPayout, currency, rates) },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
                {locale === 'es' ? 'Evolución de ventas (7 días)' : 'Sales trend (7 days)'}
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sellerData.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.25} />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#94A3B8' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #1E293B',
                        borderRadius: '8px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="sales" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <form onSubmit={handleCreateProduct} className="lg:col-span-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {locale === 'es' ? 'Publicar producto o servicio' : 'Create listing'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {locale === 'es'
                    ? 'Fija el precio exacto de tu tienda en cada moneda que aceptes.'
                    : 'Set your store price directly for each currency you accept.'}
                </p>
              </div>

              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={locale === 'es' ? 'Título del producto o servicio' : 'Product or service title'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />

              <div className="grid grid-cols-3 gap-2">
                <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white">
                  {categories.map((c) => <option key={c.id} value={c.id}>{locale === 'es' ? c.name : c.nameEn}</option>)}
                </select>
                <select value={newType} onChange={(e) => setNewType(e.target.value as 'physical' | 'service' | 'digital')} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white">
                  <option value="physical">Físico</option>
                  <option value="service">Servicio</option>
                  <option value="digital">Digital</option>
                </select>
                <input
                  type="number"
                  required
                  min="0"
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  placeholder="Stock"
                  aria-label="Stock"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">USD ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newUsd}
                    onChange={(e) => setNewUsd(e.target.value)}
                    placeholder="45.00"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">CUP</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={newCup}
                    onChange={(e) => setNewCup(e.target.value)}
                    placeholder="15000"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">EUR (€)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newEur}
                    onChange={(e) => setNewEur(e.target.value)}
                    placeholder="42.00"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <textarea
                required
                rows={2}
                minLength={10}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder={locale === 'es' ? 'Descripción clara del artículo (mínimo 10 caracteres)…' : 'Clear description (min 10 chars)…'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />

              {formError && !editingProduct && (
                <p role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </p>
              )}

              <button type="submit" className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer transition-colors">
                {locale === 'es' ? 'Publicar en mi tienda' : 'Publish listing'}
              </button>
            </form>
          </div>

          {/* STORE INVENTORY — VIEW, EDIT, PAUSE, DELETE */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {locale === 'es' ? 'Productos de mi tienda' : 'My store inventory'} ({sellerData.products.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {locale === 'es'
                    ? 'Visualiza, edita precios por moneda, pausa o elimina artículos de tu catálogo.'
                    : 'View, edit prices per currency, pause, or delete items from your store.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={sellerSearch}
                    onChange={(e) => setSellerSearch(e.target.value)}
                    placeholder={locale === 'es' ? 'Buscar SKU o título…' : 'Search SKU or title…'}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'paused')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="all">{locale === 'es' ? 'Todos' : 'All'}</option>
                  <option value="active">{locale === 'es' ? 'Activos' : 'Active'}</option>
                  <option value="paused">{locale === 'es' ? 'Pausados' : 'Paused'}</option>
                </select>
              </div>
            </div>

            {filteredSellerProducts.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                {locale === 'es'
                  ? 'No hay productos publicados que coincidan. Usa el formulario superior para agregar tu primer artículo.'
                  : 'No matching listings found. Use the form above to publish your first item.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSellerProducts.map((p) => {
                  const isConfirmingDelete = confirmDeleteId === p.id;
                  return (
                    <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-20 shrink-0 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                          <ProductVisual product={p} className="aspect-[4/3]" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono text-slate-500 dark:text-slate-400">{p.sku}</span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className={`font-semibold ${statusTone(p.status)}`}>{statusLabel(p.status, locale)}</span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                              {p.type === 'digital' ? 'Digital' : `Stock: ${p.stock}`}
                            </span>
                          </div>
                          <h3 className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {locale === 'es' ? p.title : p.titleEn}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                            {p.prices?.USD ? <span>{formatCurrencyAmount(p.prices.USD, 'USD')}</span> : null}
                            {p.prices?.CUP ? <span>{formatCurrencyAmount(p.prices.CUP, 'CUP')}</span> : null}
                            {p.prices?.EUR ? <span>{formatCurrencyAmount(p.prices.EUR, 'EUR')}</span> : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onViewProduct(p.slug)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {locale === 'es' ? 'Ver' : 'View'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          {locale === 'es' ? 'Editar' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          {p.status === 'paused' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                          {p.status === 'paused' ? (locale === 'es' ? 'Activar' : 'Activate') : (locale === 'es' ? 'Pausar' : 'Pause')}
                        </button>
                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                            >
                              {locale === 'es' ? 'Confirmar' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              {locale === 'es' ? 'No' : 'No'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {locale === 'es' ? 'Eliminar' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MANUAL PAYMENTS QUEUE */}
      {tab === 'payments' && (
        <div className="mt-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Pedido</th>
                <th className="px-4 py-3">Comprador</th>
                <th className="px-4 py-3">Método</th>
                <th className="px-4 py-3">Referencia</th>
                <th className="px-4 py-3 text-right">Monto</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-xs text-slate-900 dark:text-white">{p.orderNumber}</td>
                  <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{p.buyerName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{paymentMethodLabel(p.method, locale)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">{p.receiptReference || p.providerRef}</td>
                  <td className="px-4 py-3 font-mono text-xs text-right text-slate-900 dark:text-white tabular-nums">{formatCurrencyAmount(p.amount, p.currency)}</td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTone(p.status)}`}>{statusLabel(p.status, locale)}</td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {p.status === 'pending_review' && (
                      <>
                        <button type="button" onClick={() => handlePaymentAction(p.id, 'confirm')} className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer">
                          Confirmar
                        </button>
                        <button type="button" onClick={() => handlePaymentAction(p.id, 'reject')} className="text-xs font-semibold text-red-700 dark:text-red-400 hover:underline cursor-pointer">
                          Rechazar
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODERATION QUEUE */}
      {tab === 'moderation' && (
        <div className="mt-6 space-y-3">
          {modReviews.length === 0 ? (
            <p className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {locale === 'es' ? 'No hay reseñas pendientes de moderación.' : 'No reviews pending moderation.'}
            </p>
          ) : (
            modReviews.map((r) => (
              <div key={r.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{r.productTitle} · {r.buyerName} · {r.rating}/5</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{r.title}</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{r.body}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => handleModeration(r.id, 'approve')} className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-medium text-white cursor-pointer">
                    Aprobar
                  </button>
                  <button type="button" onClick={() => handleModeration(r.id, 'reject')} className="rounded-lg border border-red-200 dark:border-red-900 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 cursor-pointer">
                    Rechazar
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* DISPUTES */}
      {tab === 'disputes' && (
        <div className="mt-6 space-y-3">
          {disputes.map((d) => (
            <div key={d.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{d.orderNumber} · {d.sellerName}</p>
                <span className={`text-xs font-medium ${statusTone(d.status)}`}>{statusLabel(d.status, locale)}</span>
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{d.reason}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">{d.description}</p>
              {d.status === 'open' && user.roles.some((r) => ['admin', 'support', 'moderator'].includes(r)) && (
                <div className="pt-2 flex gap-2">
                  <button type="button" onClick={() => handleResolveDispute(d.id, 'resolved_buyer')} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white cursor-pointer">
                    Reembolsar comprador
                  </button>
                  <button type="button" onClick={() => handleResolveDispute(d.id, 'resolved_seller')} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                    Liberar al vendedor
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* COURIER */}
      {tab === 'courier' && (
        <div className="mt-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Tracking</th>
                <th className="px-4 py-3">Destino</th>
                <th className="px-4 py-3">Vendedor</th>
                <th className="px-4 py-3">COD</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Actualizar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {courierItems.slice(0, 12).map((item) => (
                <tr key={item.shipment.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-900 dark:text-white">{item.shipment.trackingCode}</td>
                  <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{item.address}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{item.sellerName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-900 dark:text-white tabular-nums">{item.codAmount > 0 ? formatMoney(item.codAmount, currency, rates) : '—'}</td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTone(item.shipment.status)}`}>{statusLabel(item.shipment.status, locale)}</td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {item.shipment.status !== 'delivered' && (
                      <>
                        <button type="button" onClick={() => handleCourierStatus(item.shipment.id, 'in_transit')} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                          En tránsito
                        </button>
                        <button type="button" onClick={() => handleCourierStatus(item.shipment.id, 'delivered')} className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer">
                          Entregado
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ADMIN */}
      {tab === 'admin' && adminData && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'GMV total', value: formatMoney(adminData.metrics.gmv, currency, rates) },
              { label: 'Pagos por revisar', value: String(adminData.metrics.pendingManualPayments) },
              { label: 'Disputas abiertas', value: String(adminData.metrics.openDisputes) },
              { label: 'Tiendas activas', value: String(adminData.metrics.activeSellers) },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Payouts a vendedores</h2>
                <button type="button" onClick={handleDownloadCsv} className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                  <Download className="h-3.5 w-3.5" />
                  Exportar CSV
                </button>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Vendedor</th>
                    <th className="px-4 py-2.5">Periodo</th>
                    <th className="px-4 py-2.5 text-right">Monto</th>
                    <th className="px-4 py-2.5">Estado</th>
                    <th className="px-4 py-2.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminData.payouts.map((po) => (
                    <tr key={po.id}>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{po.sellerName}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{po.periodLabel}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-900 dark:text-white tabular-nums">{formatCurrencyAmount(po.amount, po.currency)}</td>
                      <td className={`px-4 py-3 font-medium ${statusTone(po.status)}`}>{statusLabel(po.status, locale)}</td>
                      <td className="px-4 py-3 text-right">
                        {po.status !== 'paid' && (
                          <button type="button" onClick={() => handleApprovePayout(po.id)} className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                            {po.status === 'pending' ? 'Aprobar' : 'Marcar pagado'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleUpdateRate} className="lg:col-span-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 h-fit">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Tasa ref. envíos (USD → CUP)</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {locale === 'es'
                  ? 'Solo se usa como referencia para tarifas de envío; cada tienda fija sus precios por moneda.'
                  : 'Used only as a shipping baseline; stores set explicit product prices per currency.'}
              </p>
              <input
                type="number"
                value={cupRateInput}
                onChange={(e) => setCupRateInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm text-slate-900 dark:text-white"
              />
              <button type="submit" className="w-full rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 cursor-pointer">
                Actualizar referencia
              </button>
            </form>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">Registro de auditoría (audit_logs)</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto text-xs">
              {adminData.auditLogs.map((log) => (
                <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-mono font-medium text-slate-900 dark:text-white">{log.action}</span>
                    <span className="text-slate-500 dark:text-slate-400"> · {log.actorName} · {log.entity}:{log.entityId}</span>
                  </div>
                  <span className="font-mono text-slate-400">{formatDateShort(log.createdAt, locale)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AFFILIATE */}
      {tab === 'affiliate' && affiliate && (
        <div className="mt-6 space-y-6">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Tu código de afiliado (?ref=)</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">{affiliate.code}</p>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">Comisión actual: <span className="font-mono font-semibold">{(affiliate.commissionRate * 100).toFixed(0)}%</span> por venta completada</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Clics', value: String(affiliate.clicks) },
              { label: 'Conversiones', value: String(affiliate.conversions) },
              { label: 'Ganado total', value: formatMoney(affiliate.totalEarned, currency, rates) },
              { label: 'Saldo pendiente', value: formatMoney(affiliate.pendingBalance, currency, rates) },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">{k.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EDIT PRODUCT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {locale === 'es' ? 'Editar producto' : 'Edit product'}
                </h2>
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400">{editingProduct.sku}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Cerrar"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Título' : 'Title'}
              </label>
              <input
                required
                minLength={3}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Categoría</label>
                <select value={editCat} onChange={(e) => setEditCat(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs text-slate-900 dark:text-white">
                  {categories.map((c) => <option key={c.id} value={c.id}>{locale === 'es' ? c.name : c.nameEn}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Tipo</label>
                <select value={editType} onChange={(e) => setEditType(e.target.value as 'physical' | 'service' | 'digital')} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs text-slate-900 dark:text-white">
                  <option value="physical">Físico</option>
                  <option value="service">Servicio</option>
                  <option value="digital">Digital</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Estado</label>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as 'active' | 'paused')} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs text-slate-900 dark:text-white">
                  <option value="active">Activo</option>
                  <option value="paused">Pausado</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Stock</label>
                <input type="number" min="0" required value={editStock} onChange={(e) => setEditStock(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs font-mono text-slate-900 dark:text-white" />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {locale === 'es' ? 'Precios fijados por tu tienda' : 'Store-defined prices'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">USD ($)</label>
                  <input type="number" min="0" step="0.01" value={editUsd} onChange={(e) => setEditUsd(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">CUP</label>
                  <input type="number" min="0" step="1" value={editCup} onChange={(e) => setEditCup(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">EUR (€)</label>
                  <input type="number" min="0" step="0.01" value={editEur} onChange={(e) => setEditEur(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Descripción</label>
              <textarea
                required
                rows={3}
                minLength={10}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            {formError && (
              <p role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {locale === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {editSaving ? 'Guardando…' : locale === 'es' ? 'Guardar cambios' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
