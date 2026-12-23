import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { apiFetch, getApiToken } from '../lib/api';
import { formatDateShort, formatMoney, paymentMethodLabel, statusLabel, statusTone } from '../lib/formatters';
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

type Tab = 'seller' | 'courier' | 'payments' | 'moderation' | 'disputes' | 'admin' | 'affiliate';

interface Props {
  user: UserPublic | null;
  categories: Category[];
  locale: Locale;
  currency: Currency;
  rates: ExchangeRates;
  onRequireAuth: () => void;
  onOpenSellerOnboarding: () => void;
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

  // Data slices
  const [sellerData, setSellerData] = useState<{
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

  // Forms
  const [newTitle, setNewTitle] = useState('');
  const [newPrice, setNewPrice] = useState('45');
  const [newStock, setNewStock] = useState('10');
  const [newType, setNewType] = useState<'physical' | 'service' | 'digital'>('physical');
  const [newCat, setNewCat] = useState(categories[0]?.id || 'c-solar');
  const [newDesc, setNewDesc] = useState('');
  const [cupRateInput, setCupRateInput] = useState(String(rates.USD_CUP));

  useEffect(() => {
    setTab(defaultTab);
  }, [user?.id]);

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

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {locale === 'es' ? 'Panel operativo por rol' : 'Role-based operations console'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {locale === 'es'
            ? 'Inicia sesión como vendedor, soporte, mensajero, afiliado o administrador para gestionar operaciones.'
            : 'Sign in as seller, support, courier, affiliate, or admin to manage operations.'}
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
        >
          {locale === 'es' ? 'Entrar' : 'Sign in'}
        </button>
      </div>
    );
  }

  const allTabs: Array<{ id: Tab; label: string; allowed: boolean }> = [
    { id: 'admin', label: locale === 'es' ? 'Administración' : 'Admin', allowed: user.roles.includes('admin') },
    { id: 'seller', label: locale === 'es' ? 'Vendedor' : 'Seller', allowed: user.roles.some((r) => ['seller', 'admin'].includes(r)) },
    { id: 'payments', label: locale === 'es' ? 'Pagos manuales' : 'Manual payments', allowed: user.roles.some((r) => ['support', 'admin'].includes(r)) },
    { id: 'moderation', label: locale === 'es' ? 'Moderación' : 'Moderation', allowed: user.roles.some((r) => ['moderator', 'support', 'admin'].includes(r)) },
    { id: 'disputes', label: locale === 'es' ? 'Disputas' : 'Disputes', allowed: true },
    { id: 'courier', label: locale === 'es' ? 'Mensajería' : 'Courier', allowed: user.roles.some((r) => ['courier', 'admin'].includes(r)) },
    { id: 'affiliate', label: locale === 'es' ? 'Afiliados' : 'Affiliates', allowed: true },
  ];
  const tabs = allTabs.filter((item) => item.allowed);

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
    await apiFetch('/api/v1/seller/products', {
      method: 'POST',
      body: JSON.stringify({
        title: newTitle,
        categoryId: newCat,
        type: newType,
        price: Number(newPrice),
        stock: Number(newStock),
        description: newDesc,
      }),
    });
    setNewTitle('');
    setNewDesc('');
    setNotice('Producto publicado en el catálogo.');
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
    setNotice(`Tasa actualizada: 1 USD = ${res.exchangeRates.USD_CUP} CUP`);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {locale === 'es' ? 'Panel operativo' : 'Operations console'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {user.name} · {user.roles.join(', ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { setTab(item.id); setNotice(''); }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div role="status" aria-live="polite" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {!user.sellerId && (
        <div className="mt-6 rounded-xl bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              {locale === 'es' ? '¿Quieres vender tus productos o servicios?' : 'Want to sell your products or services?'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {locale === 'es'
                ? 'Crea tu tienda en 3 pasos, configura tu método de cobro y empieza a publicar hoy.'
                : 'Set up your store in 3 steps, configure payouts, and start listing today.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSellerOnboarding}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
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
              <div key={kpi.label} className="rounded-xl bg-white border border-slate-200 p-4">
                <p className="text-xs text-slate-500">{kpi.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-5">
              <h2 className="font-display text-sm font-semibold text-slate-900 mb-4">
                {locale === 'es' ? 'Evolución de ventas (7 días)' : 'Sales trend (7 days)'}
              </h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sellerData.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="sales" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <form onSubmit={handleCreateProduct} className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                {locale === 'es' ? 'Publicar producto o servicio' : 'Create listing'}
              </h2>
              <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={locale === 'es' ? 'Título' : 'Title'} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
                  {categories.map((c) => <option key={c.id} value={c.id}>{locale === 'es' ? c.name : c.nameEn}</option>)}
                </select>
                <select value={newType} onChange={(e) => setNewType(e.target.value as 'physical' | 'service' | 'digital')} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
                  <option value="physical">Físico</option>
                  <option value="service">Servicio</option>
                  <option value="digital">Digital</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" required min="1" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder="Precio USD" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                <input type="number" required min="0" value={newStock} onChange={(e) => setNewStock(e.target.value)} placeholder="Stock" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
              </div>
              <textarea required rows={2} minLength={10} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder={locale === 'es' ? 'Descripción clara del artículo…' : 'Clear description…'} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button type="submit" className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer">
                {locale === 'es' ? 'Publicar ahora' : 'Publish listing'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MANUAL PAYMENTS QUEUE */}
      {tab === 'payments' && (
        <div className="mt-6 rounded-xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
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
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs text-slate-900">{p.orderNumber}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{p.buyerName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{paymentMethodLabel(p.method, locale)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.receiptReference || p.providerRef}</td>
                  <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{formatMoney(p.amount, currency, rates)}</td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTone(p.status)}`}>{statusLabel(p.status, locale)}</td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {p.status === 'pending_review' && (
                      <>
                        <button type="button" onClick={() => handlePaymentAction(p.id, 'confirm')} className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer">
                          Confirmar
                        </button>
                        <button type="button" onClick={() => handlePaymentAction(p.id, 'reject')} className="text-xs font-semibold text-red-700 hover:underline cursor-pointer">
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
            <p className="rounded-xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
              {locale === 'es' ? 'No hay reseñas pendientes de moderación.' : 'No reviews pending moderation.'}
            </p>
          ) : (
            modReviews.map((r) => (
              <div key={r.id} className="rounded-xl bg-white border border-slate-200 p-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">{r.productTitle} · {r.buyerName} · {r.rating}/5</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{r.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{r.body}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => handleModeration(r.id, 'approve')} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white cursor-pointer">
                    Aprobar
                  </button>
                  <button type="button" onClick={() => handleModeration(r.id, 'reject')} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 cursor-pointer">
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
            <div key={d.id} className="rounded-xl bg-white border border-slate-200 p-5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs font-semibold text-slate-900">{d.orderNumber} · {d.sellerName}</p>
                <span className={`text-xs font-medium ${statusTone(d.status)}`}>{statusLabel(d.status, locale)}</span>
              </div>
              <p className="text-sm font-semibold text-slate-900">{d.reason}</p>
              <p className="text-sm text-slate-600">{d.description}</p>
              {d.status === 'open' && user.roles.some((r) => ['admin', 'support', 'moderator'].includes(r)) && (
                <div className="pt-2 flex gap-2">
                  <button type="button" onClick={() => handleResolveDispute(d.id, 'resolved_buyer')} className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer">
                    Reembolsar comprador
                  </button>
                  <button type="button" onClick={() => handleResolveDispute(d.id, 'resolved_seller')} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 cursor-pointer">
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
        <div className="mt-6 rounded-xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Tracking</th>
                <th className="px-4 py-3">Destino</th>
                <th className="px-4 py-3">Vendedor</th>
                <th className="px-4 py-3">COD</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Actualizar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courierItems.slice(0, 12).map((item) => (
                <tr key={item.shipment.id}>
                  <td className="px-4 py-3 font-mono text-xs">{item.shipment.trackingCode}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{item.address}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{item.sellerName}</td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">{item.codAmount > 0 ? formatMoney(item.codAmount, currency, rates) : '—'}</td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTone(item.shipment.status)}`}>{statusLabel(item.shipment.status, locale)}</td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {item.shipment.status !== 'delivered' && (
                      <>
                        <button type="button" onClick={() => handleCourierStatus(item.shipment.id, 'in_transit')} className="text-xs font-medium text-blue-700 hover:underline cursor-pointer">
                          En tránsito
                        </button>
                        <button type="button" onClick={() => handleCourierStatus(item.shipment.id, 'delivered')} className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer">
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
              <div key={k.label} className="rounded-xl bg-white border border-slate-200 p-4">
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-xl bg-white border border-slate-200 overflow-x-auto">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h2 className="font-display text-sm font-semibold text-slate-900">Payouts a vendedores</h2>
                <button type="button" onClick={handleDownloadCsv} className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline cursor-pointer">
                  <Download className="h-3.5 w-3.5" />
                  Exportar CSV
                </button>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Vendedor</th>
                    <th className="px-4 py-2.5">Periodo</th>
                    <th className="px-4 py-2.5 text-right">Monto</th>
                    <th className="px-4 py-2.5">Estado</th>
                    <th className="px-4 py-2.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminData.payouts.map((po) => (
                    <tr key={po.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{po.sellerName}</td>
                      <td className="px-4 py-3 text-slate-600">{po.periodLabel}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatMoney(po.amount, currency, rates)}</td>
                      <td className={`px-4 py-3 font-medium ${statusTone(po.status)}`}>{statusLabel(po.status, locale)}</td>
                      <td className="px-4 py-3 text-right">
                        {po.status !== 'paid' && (
                          <button type="button" onClick={() => handleApprovePayout(po.id)} className="font-semibold text-blue-700 hover:underline cursor-pointer">
                            {po.status === 'pending' ? 'Aprobar' : 'Marcar pagado'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleUpdateRate} className="lg:col-span-4 rounded-xl bg-white border border-slate-200 p-5 space-y-3 h-fit">
              <h2 className="font-display text-sm font-semibold text-slate-900">Tasa de cambio (USD → CUP)</h2>
              <input
                type="number"
                value={cupRateInput}
                onChange={(e) => setCupRateInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
              <button type="submit" className="w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer">
                Actualizar tasa
              </button>
            </form>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">Registro de auditoría (audit_logs)</h2>
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
              {adminData.auditLogs.map((log) => (
                <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-mono font-medium text-slate-900">{log.action}</span>
                    <span className="text-slate-500"> · {log.actorName} · {log.entity}:{log.entityId}</span>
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
          <div className="rounded-xl bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">Tu código de afiliado (?ref=)</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">{affiliate.code}</p>
            </div>
            <p className="text-xs text-slate-600">Comisión actual: <span className="font-mono font-semibold">{(affiliate.commissionRate * 100).toFixed(0)}%</span> por venta completada</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Clics', value: String(affiliate.clicks) },
              { label: 'Conversiones', value: String(affiliate.conversions) },
              { label: 'Ganado total', value: formatMoney(affiliate.totalEarned, currency, rates) },
              { label: 'Saldo pendiente', value: formatMoney(affiliate.pendingBalance, currency, rates) },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-white border border-slate-200 p-4">
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">{k.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
