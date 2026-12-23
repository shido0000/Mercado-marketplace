import { useEffect, useState } from 'react';
import { Send, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Conversation, Locale, Message, UserPublic } from '../types/mercado';

interface Props {
  open: boolean;
  initialConversationId?: string | null;
  user: UserPublic | null;
  locale: Locale;
  onClose: () => void;
}

export function ChatModal({ open, initialConversationId, user, locale, onClose }: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId || null);
  const [draft, setDraft] = useState('');
  const [warning, setWarning] = useState('');

  async function load() {
    if (!user) return;
    const res = await apiFetch<{ items: Conversation[] }>('/api/v1/conversations');
    setConversations(res.items);
    if (initialConversationId) setActiveId(initialConversationId);
    else if (!activeId && res.items[0]) setActiveId(res.items[0].id);
  }

  useEffect(() => {
    if (open && user) load();
  }, [open, user, initialConversationId]);

  if (!open) return null;

  const active = conversations.find((c) => c.id === activeId) || conversations[0];

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !draft.trim()) return;
    setWarning('');
    const res = await apiFetch<{ message: Message; warning?: string }>(
      `/api/v1/conversations/${active.id}/messages`,
      { method: 'POST', body: JSON.stringify({ body: draft }) }
    );
    if (res.warning) setWarning(res.warning);
    setDraft('');
    setConversations((prev) =>
      prev.map((c) => (c.id === active.id ? { ...c, messages: [...c.messages, res.message] } : c))
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex h-[540px] w-full max-w-3xl overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <aside className="w-64 border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex flex-col">
          <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3.5 text-sm font-semibold text-slate-900 dark:text-white">
            {locale === 'es' ? 'Mensajes' : 'Messages'}
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
            {conversations.length === 0 ? (
              <p className="p-4 text-xs text-slate-500 dark:text-slate-400">
                {locale === 'es' ? 'Sin conversaciones activas.' : 'No active conversations.'}
              </p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                    active?.id === c.id ? 'bg-white dark:bg-slate-900' : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{c.sellerName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{c.productTitle || c.buyerName}</p>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="flex flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {active ? active.sellerName : locale === 'es' ? 'Chat protegido' : 'Protected chat'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {locale === 'es' ? 'Enlaces externos y teléfonos se ocultan automáticamente.' : 'External links and phones are automatically masked.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar chat"
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-white dark:bg-slate-900">
            {active?.messages.map((m) => {
              const mine = m.senderId === user?.id;
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-sm ${
                      mine ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <p className="text-[10px] opacity-75 mb-0.5">{m.senderName}</p>
                    <p>{m.body}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {warning && (
            <div className="bg-amber-50 dark:bg-amber-950/60 border-t border-amber-200 dark:border-amber-900/60 px-4 py-2 text-xs text-amber-800 dark:text-amber-300">
              {warning}
            </div>
          )}

          <form onSubmit={handleSend} className="border-t border-slate-200 dark:border-slate-800 p-3 flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={locale === 'es' ? 'Escribe un mensaje…' : 'Write a message…'}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={!active || !draft.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
