import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { apiFetch, setApiToken } from '../lib/api';
import type { Locale, Role, UserPublic } from '../types/mercado';

interface Props {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onSuccess: (user: UserPublic) => void;
}

interface AdminStatus {
  adminEmail: string;
  claimed: boolean;
  envConfigured: boolean;
  demoAuthEnabled: boolean;
}

const DEMO_ROLES: Array<{ role: Role; labelEs: string; labelEn: string; descEs: string }> = [
  { role: 'buyer', labelEs: 'Comprador / Afiliado', labelEn: 'Buyer / Affiliate', descEs: 'Camila Rodríguez · CAMILA10' },
  { role: 'seller', labelEs: 'Vendedor', labelEn: 'Seller', descEs: 'SolHabana Energía' },
  { role: 'courier', labelEs: 'Mensajero', labelEn: 'Courier', descEs: 'Yoel Martí' },
  { role: 'support', labelEs: 'Soporte / Moderador', labelEn: 'Support / Moderator', descEs: 'Laura Valdés' },
  { role: 'admin', labelEs: 'Administrador', labelEn: 'Admin', descEs: 'Mateo Herrera' },
];

export function AuthModal({ open, locale, onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<'login' | 'register' | 'admin'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [country, setCountry] = useState<'CU' | 'US' | 'ES'>('CU');
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    apiFetch<AdminStatus>('/api/v1/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => setAdminStatus(null));
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, password, country };
      const res = await apiFetch<{ token: string; user: UserPublic }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setApiToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de autenticación.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminAction(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const needsClaim = adminStatus && !adminStatus.claimed && !adminStatus.envConfigured;
      const endpoint = needsClaim ? '/api/v1/auth/admin-claim' : '/api/v1/auth/login';
      const payload = needsClaim
        ? { password: adminPassword }
        : { email: adminStatus?.adminEmail || 'admin@mercado.cu', password: adminPassword };
      const res = await apiFetch<{ token: string; user: UserPublic }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setApiToken(res.token);
      setAdminPassword('');
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo acceder como administrador.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoRole(role: Role) {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserPublic }>('/api/v1/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setApiToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar la sesión.');
    } finally {
      setLoading(false);
    }
  }

  const needsAdminClaim = Boolean(adminStatus && !adminStatus.claimed && !adminStatus.envConfigured);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl bg-white border border-slate-200 p-6 shadow-xl max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {mode === 'login'
              ? locale === 'es' ? 'Iniciar sesión en Mercado' : 'Sign in to Mercado'
              : mode === 'register'
                ? locale === 'es' ? 'Crear cuenta' : 'Create account'
                : locale === 'es' ? 'Acceso Administrador' : 'Admin access'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {locale === 'es' ? 'Entrar' : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {locale === 'es' ? 'Registrarse' : 'Register'}
          </button>
          <button
            type="button"
            onClick={() => { setMode('admin'); setError(''); }}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${mode === 'admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Admin
          </button>
        </div>

        {mode === 'admin' ? (
          <form onSubmit={handleAdminAction} className="mt-4 space-y-3.5">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-blue-700" />
                <span>{adminStatus?.adminEmail || 'admin@mercado.cu'}</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                {needsAdminClaim
                  ? locale === 'es'
                    ? 'Primer acceso: define la contraseña inicial del administrador para activar la cuenta (mínimo 8 caracteres).'
                    : 'First-time setup: choose an admin password (min 8 chars) to activate the admin account.'
                  : adminStatus?.envConfigured
                    ? locale === 'es'
                      ? 'Ingresa la contraseña configurada en ADMIN_INITIAL_PASSWORD.'
                      : 'Enter the password configured in ADMIN_INITIAL_PASSWORD.'
                    : locale === 'es'
                      ? 'La cuenta de administrador ya fue activada. Ingresa tu contraseña.'
                      : 'Admin account is active. Enter your password.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {needsAdminClaim
                  ? locale === 'es' ? 'Nueva contraseña de Administrador *' : 'New Admin password *'
                  : locale === 'es' ? 'Contraseña de Administrador *' : 'Admin password *'}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? locale === 'es' ? 'Verificando…' : 'Checking…'
                : needsAdminClaim
                  ? locale === 'es' ? 'Activar Admin y entrar' : 'Claim Admin & sign in'
                  : locale === 'es' ? 'Entrar como Administrador' : 'Sign in as Admin'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {locale === 'es' ? 'Nombre completo' : 'Full name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {locale === 'es' ? 'País' : 'Country'}
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value as 'CU' | 'US' | 'ES')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    <option value="CU">Cuba (CU)</option>
                    <option value="US">United States (US)</option>
                    <option value="ES">España (ES)</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {locale === 'es' ? 'Correo electrónico' : 'Email'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.cu"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {locale === 'es' ? 'Contraseña' : 'Password'}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? locale === 'es' ? 'Verificando…' : 'Checking…'
                : mode === 'login'
                  ? locale === 'es' ? 'Iniciar sesión' : 'Sign in'
                  : locale === 'es' ? 'Crear cuenta' : 'Create account'}
            </button>
          </form>
        )}

        {adminStatus?.demoAuthEnabled && (
          <div className="mt-5 pt-4 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              {locale === 'es' ? 'Acceso rápido por rol (entorno dev)' : 'Quick role access (dev)'}
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoRole(item.role)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-medium text-slate-900">
                    {locale === 'es' ? item.labelEs : item.labelEn}
                  </span>
                  <span className="text-[11px] text-slate-500 truncate ml-2">{item.descEs}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
