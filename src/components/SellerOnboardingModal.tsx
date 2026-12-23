import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Store, X } from 'lucide-react';
import { apiFetch, setApiToken } from '../lib/api';
import type { Locale, Seller, UserPublic } from '../types/mercado';

interface Props {
  open: boolean;
  locale: Locale;
  user: UserPublic | null;
  onRequireAuth: () => void;
  onClose: () => void;
  onCreated: (payload: { seller: Seller; user: UserPublic }) => void;
}

export function SellerOnboardingModal({
  open,
  locale,
  user,
  onRequireAuth,
  onClose,
  onCreated,
}: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [storeName, setStoreName] = useState('');
  const [city, setCity] = useState('La Habana');
  const [country, setCountry] = useState<'CU' | 'US' | 'ES'>('CU');
  const [description, setDescription] = useState('');
  const [returnsPolicy, setReturnsPolicy] = useState(
    'Devolución gratuita dentro de 7 días si el artículo presenta defecto o no coincide con la descripción.'
  );
  const [shippingPolicy, setShippingPolicy] = useState(
    'Despacho en 24h hábiles dentro de ciudad y de 2 a 5 días hacia otras provincias.'
  );

  const [planCode, setPlanCode] = useState<'starter' | 'pro'>('starter');
  const [acceptsCod, setAcceptsCod] = useState(true);
  const [idDocumentRef, setIdDocumentRef] = useState('');

  const [payoutMethodType, setPayoutMethodType] = useState<'bank_transfer' | 'zelle' | 'paypal'>('bank_transfer');
  const [payoutDetails, setPayoutDetails] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  function handleNextFromStep1(e: React.FormEvent) {
    e.preventDefault();
    if (storeName.trim().length < 3) {
      setError(locale === 'es' ? 'El nombre de tu tienda debe tener al menos 3 caracteres.' : 'Store name must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError(locale === 'es' ? 'Escribe una descripción de al menos 10 caracteres.' : 'Description must be at least 10 characters.');
      return;
    }
    setError('');
    setStep(2);
  }

  function handleNextFromStep2(e: React.FormEvent) {
    e.preventDefault();
    if (idDocumentRef.trim().length < 4) {
      setError(locale === 'es' ? 'Ingresa tu carné de identidad, licencia o NIT.' : 'Enter your ID or business registration number.');
      return;
    }
    setError('');
    setStep(3);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (payoutDetails.trim().length < 4) {
      setError(locale === 'es' ? 'Ingresa los datos de tu cuenta para recibir pagos.' : 'Enter your payout account details.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ seller: Seller; user: UserPublic; token: string }>('/api/v1/seller/apply', {
        method: 'POST',
        body: JSON.stringify({
          storeName,
          city,
          country,
          description,
          returnsPolicy,
          shippingPolicy,
          planCode,
          acceptsCod,
          idDocumentRef,
          payoutMethodType,
          payoutDetails,
        }),
      });
      setApiToken(res.token);
      onCreated({ seller: res.seller, user: res.user });
      setStep(1);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la tienda.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 dark:bg-blue-600 text-white">
              <Store className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {locale === 'es' ? 'Crear mi tienda en Mercado' : 'Create your Mercado store'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {locale === 'es' ? `Paso ${step} de 3` : `Step ${step} of 3`}
              </p>
            </div>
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

        <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
          {[
            { n: 1, label: locale === 'es' ? '1. Tienda' : '1. Store' },
            { n: 2, label: locale === 'es' ? '2. Verificación' : '2. Verification' },
            { n: 3, label: locale === 'es' ? '3. Cobros' : '3. Payouts' },
          ].map((item) => (
            <div
              key={item.n}
              className={`rounded-md px-2.5 py-1.5 text-center font-medium border ${
                step === item.n
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200'
                  : step > item.n
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.label}
            </div>
          ))}
        </div>

        {!user && (
          <div className="mt-4 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex items-center justify-between gap-3">
            <p className="text-xs text-amber-900 dark:text-amber-200">
              {locale === 'es'
                ? 'Necesitas una cuenta para asociar tu tienda.'
                : 'Sign in or register an account to link your store.'}
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="rounded-md bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {locale === 'es' ? 'Entrar / Registrarme' : 'Sign in'}
            </button>
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleNextFromStep1} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Nombre de tu tienda *' : 'Store name *'}
              </label>
              <input
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Ej. Energía Solar Vedado"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {locale === 'es' ? 'Ciudad *' : 'City *'}
                </label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {locale === 'es' ? 'País *' : 'Country *'}
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value as 'CU' | 'US' | 'ES')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="CU">Cuba</option>
                  <option value="US">United States</option>
                  <option value="ES">España</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Descripción de lo que vendes *' : 'Store description *'}
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={locale === 'es' ? 'Cuéntales a los compradores qué ofreces y tu garantía…' : 'Describe your products and guarantees…'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Política de envíos' : 'Shipping policy'}
              </label>
              <input
                required
                value={shippingPolicy}
                onChange={(e) => setShippingPolicy(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Política de devoluciones' : 'Returns policy'}
              </label>
              <input
                required
                value={returnsPolicy}
                onChange={(e) => setReturnsPolicy(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2">{error}</p>}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <span>{locale === 'es' ? 'Siguiente' : 'Next'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleNextFromStep2} className="mt-5 space-y-4">
            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                {locale === 'es' ? 'Elige tu plan' : 'Choose your plan'}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPlanCode('starter')}
                  className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                    planCode === 'starter'
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/50'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Plan Básico</p>
                  <p className="font-mono text-xs text-slate-600 dark:text-slate-400 mt-0.5">$0/mes · 10% comisión</p>
                </button>
                <button
                  type="button"
                  onClick={() => setPlanCode('pro')}
                  className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                    planCode === 'pro'
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/50'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Plan Comercio</p>
                  <p className="font-mono text-xs text-slate-600 dark:text-slate-400 mt-0.5">$19/mes · 8% comisión</p>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Documento de identidad o licencia (CI / TCP / MiPYME) *' : 'Identity / Business ID *'}
              </label>
              <input
                required
                value={idDocumentRef}
                onChange={(e) => setIdDocumentRef(e.target.value)}
                placeholder="Ej. CI 92011512345 o TCP-4410"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptsCod}
                onChange={(e) => setAcceptsCod(e.target.checked)}
                className="accent-blue-600"
              />
              <span>
                {locale === 'es'
                  ? 'Aceptar pagos en efectivo contra entrega (recomendado en Cuba)'
                  : 'Accept cash on delivery (recommended for Cuba)'}
              </span>
            </label>

            {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2">{error}</p>}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => { setError(''); setStep(1); }}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {locale === 'es' ? 'Atrás' : 'Back'}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <span>{locale === 'es' ? 'Siguiente' : 'Next'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                {locale === 'es' ? '¿Cómo deseas recibir tus liquidaciones (payouts)?' : 'How should we send your payouts?'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['bank_transfer', 'Tarjeta / Banco'],
                    ['zelle', 'Zelle'],
                    ['paypal', 'PayPal'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPayoutMethodType(val)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                      payoutMethodType === val
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {payoutMethodType === 'bank_transfer'
                  ? locale === 'es' ? 'Número de tarjeta CUP/MLC o cuenta bancaria *' : 'Bank account / card number *'
                  : payoutMethodType === 'zelle'
                    ? 'Correo o teléfono Zelle *'
                    : 'Correo PayPal *'}
              </label>
              <input
                required
                value={payoutDetails}
                onChange={(e) => setPayoutDetails(e.target.value)}
                placeholder={payoutMethodType === 'bank_transfer' ? '9204 0000 0000 1234' : 'pagos@tutienda.com'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white">{storeName}</p>
              <p>{city}, {country} · {planCode === 'pro' ? 'Plan Comercio (8%)' : 'Plan Básico (10%)'}</p>
            </div>

            {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2">{error}</p>}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => { setError(''); setStep(2); }}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {locale === 'es' ? 'Atrás' : 'Back'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{submitting ? 'Activando…' : locale === 'es' ? 'Abrir mi tienda' : 'Launch store'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
