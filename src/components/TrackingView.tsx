import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { formatDateShort, statusLabel, statusTone } from '../lib/formatters';
import type { Locale, ShipmentStatus } from '../types/mercado';
import { t } from '../i18n/translations';

interface TrackResult {
  trackingCode: string;
  orderNumber: string;
  sellerName: string;
  carrier: string;
  courierName: string;
  status: ShipmentStatus;
  city: string;
  events: { status: ShipmentStatus; note: string; at: string }[];
}

export function TrackingView({ initialCode, locale }: { initialCode: string; locale: Locale }) {
  const copy = t(locale);
  const [code, setCode] = useState(initialCode || 'TRK-CU-88104');
  const [result, setResult] = useState<TrackResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function lookup(target: string) {
    if (!target.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<TrackResult>(`/api/v1/track/${encodeURIComponent(target.trim())}`);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Código no encontrado.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode);
      lookup(initialCode);
    }
  }, [initialCode]);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
      <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{copy.trackTitle}</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        {locale === 'es'
          ? 'Consulta el estado de cualquier envío sin iniciar sesión.'
          : 'Check any shipment status publicly without signing in.'}
      </p>

      <form
        onSubmit={(e) => { e.preventDefault(); lookup(code); }}
        className="mt-6 flex flex-col sm:flex-row gap-2.5"
      >
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={copy.trackPlaceholder}
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 font-mono text-sm text-slate-900 dark:text-white uppercase"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          {loading ? '…' : copy.trackBtn}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>{locale === 'es' ? 'Ejemplos:' : 'Samples:'}</span>
        {['TRK-CU-88101', 'TRK-CU-88104', 'TRK-CU-88105'].map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => { setCode(sample); lookup(sample); }}
            className="font-mono text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            {sample}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="mt-6 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white">{result.trackingCode}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {result.orderNumber} · {result.sellerName} · {result.city}
              </p>
            </div>
            <div className="text-right">
              <p className={`text-sm font-semibold ${statusTone(result.status)}`}>{statusLabel(result.status, locale)}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{result.courierName}</p>
            </div>
          </div>

          <ol className="mt-6 space-y-4">
            {result.events.map((ev, i) => (
              <li key={`${ev.at}-${i}`} className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{statusLabel(ev.status, locale)}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{ev.note}</p>
                </div>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                  {formatDateShort(ev.at, locale)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
