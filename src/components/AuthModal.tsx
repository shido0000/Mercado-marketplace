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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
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
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${mode === 'login' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}
          >
            {locale === 'es' ? 'Entrar' : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${mode === 'register' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}
          >
            {locale === 'es' ? 'Registrarse' : 'Register'}
          </button>
          <button
            type="button"
            onClick={() => { setMode('admin'); setError(''); }}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${mode === 'admin' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}
          >
            Admin
          </button>
        </div>

        {mode === 'admin' ? (
          <form onSubmit={handleAdminAction} className="mt-4 space-y-3.5">
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>{adminStatus?.adminEmail || 'admin@mercado.cu'}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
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
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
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
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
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
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {locale === 'es' ? 'Nombre completo' : 'Full name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {locale === 'es' ? 'País' : 'Country'}
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value as 'CU' | 'US' | 'ES')}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                  >
                    <option value="CU">Cuba (CU)</option>
                    <option value="US">United States (US)</option>
                    <option value="ES">España (ES)</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Correo electrónico' : 'Email'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.cu"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {locale === 'es' ? 'Contraseña' : 'Password'}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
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
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
              {locale === 'es' ? 'Acceso rápido por rol (entorno dev)' : 'Quick role access (dev)'}
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoRole(item.role)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-medium text-slate-900 dark:text-white">
                    {locale === 'es' ? item.labelEs : item.labelEn}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate ml-2">{item.descEs}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
