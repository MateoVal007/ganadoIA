import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Headphones, LoaderCircle, MessageCircle, Plus, Send, X } from 'lucide-react';
import {
  supportApi,
  type SupportMessage,
  type SupportTicket,
} from '../../controllers/support.controller';
import { getFormError } from '../../controllers/form-error.controller';
import type { FeedbackNotice } from './FeedbackToast';
import styles from './SupportCenter.module.css';

const statusLabels: Record<string, string> = {
  NEW: 'Nuevo',
  IN_REVIEW: 'En atención',
  WAITING_RESPONSE: 'Esperando respuesta',
  RESOLVED: 'Resuelto',
  CLOSED: 'Cerrado',
};
const priorityLabels: Record<string, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};
export function SupportCenter({
  ranchId,
  agent = false,
  notify,
}: {
  ranchId?: number;
  agent?: boolean;
  notify: (n: FeedbackNotice) => void;
}) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]),
    [selected, setSelected] = useState<SupportTicket | null>(null),
    [messages, setMessages] = useState<SupportMessage[]>([]),
    [creating, setCreating] = useState(false),
    [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      const r = await supportApi.tickets();
      setTickets(r.tickets);
      setSelected((s) => (s ? (r.tickets.find((t) => t.id === s.id) ?? null) : s));
    } catch (e) {
      notify({ kind: 'error', message: getFormError(e) });
    } finally {
      setLoading(false);
    }
  }, [notify]);
  const loadMessages = useCallback(
    async (id: number) => {
      try {
        setMessages(await supportApi.messages(id));
      } catch (e) {
        notify({ kind: 'error', message: getFormError(e) });
      }
    },
    [notify],
  );
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(timer);
  }, [load]);
  useEffect(() => {
    if (selected) void loadMessages(selected.id);
    else setMessages([]);
  }, [selected, loadMessages]);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ranchId) return;
    const form = event.currentTarget,
      d = new FormData(form);
    try {
      const r = await supportApi.create({
        ranchId,
        subject: String(d.get('subject')),
        category: String(d.get('category')),
        priority: String(d.get('priority')),
        message: String(d.get('message')),
      });
      notify({ kind: 'success', message: r.message });
      setCreating(false);
      form.reset();
      await load();
    } catch (e) {
      notify({ kind: 'error', message: getFormError(e) });
    }
  }
  async function action(kind: 'accept' | 'close') {
    if (!selected) return;
    try {
      const r = await supportApi[kind](selected.id);
      notify({ kind: 'success', message: r.message });
      await load();
    } catch (e) {
      notify({ kind: 'error', message: getFormError(e) });
    }
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget,
      d = new FormData(form),
      message = String(d.get('message')).trim();
    if (!message) return;
    try {
      await supportApi.send(selected.id, message);
      form.reset();
      await Promise.all([load(), loadMessages(selected.id)]);
    } catch (e) {
      notify({ kind: 'error', message: getFormError(e) });
    }
  }
  const closed = selected && ['RESOLVED', 'CLOSED'].includes(selected.status);
  return (
    <div className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2>{agent ? 'Bandeja de soporte' : 'Mis consultas'}</h2>
            <p>
              {agent
                ? 'Casos disponibles y asignados a ti.'
                : 'Abre una consulta y conversa con soporte.'}
            </p>
          </div>
          {!agent && (
            <button type="button" className={styles.primary} onClick={() => setCreating(true)}>
              <Plus />
              Nueva consulta
            </button>
          )}
        </div>
        {loading ? (
          <div className={styles.empty}>
            <LoaderCircle className={styles.spin} />
            Cargando…
          </div>
        ) : tickets.length === 0 ? (
          <div className={styles.empty}>
            <Headphones />
            <b>No hay consultas</b>
            <span>
              {agent
                ? 'Los nuevos casos aparecerán aquí.'
                : 'Cuando necesites ayuda, abre una nueva consulta.'}
            </span>
          </div>
        ) : (
          <div className={styles.ticketList}>
            {tickets.map((t) => (
              <button
                type="button"
                key={t.id}
                className={`${styles.ticket} ${selected?.id === t.id ? styles.selected : ''}`}
                onClick={() => setSelected(t)}
              >
                <span>
                  <b>{t.subject}</b>
                  <small>
                    {t.ticketNumber} · {t.organization}
                  </small>
                </span>
                <i data-status={t.status}>{statusLabels[t.status] ?? t.status}</i>
              </button>
            ))}
          </div>
        )}
      </section>
      <section className={styles.panel}>
        {!selected ? (
          <div className={styles.empty}>
            <MessageCircle />
            <b>Selecciona una consulta</b>
            <span>Aquí verás la conversación completa.</span>
          </div>
        ) : (
          <>
            <div className={styles.chatHeader}>
              <div>
                <h2>{selected.subject}</h2>
                <p>
                  {agent
                    ? `${selected.customer} · ${selected.customerEmail}`
                    : `Prioridad ${priorityLabels[selected.priority] ?? selected.priority}`}
                </p>
              </div>
              <div className={styles.chatActions}>
                {agent && !selected.assignedAgentId && (
                  <button
                    type="button"
                    className={styles.primary}
                    onClick={() => void action('accept')}
                  >
                    <CheckCircle2 />
                    Aceptar caso
                  </button>
                )}{' '}
                {!closed && (!agent || selected.assignedAgentId) && (
                  <button
                    type="button"
                    className={styles.close}
                    onClick={() => void action('close')}
                  >
                    <X />
                    Cerrar caso
                  </button>
                )}
                {closed && (
                  <button
                    type="button"
                    className={styles.close}
                    onClick={async () => {
                      if (!window.confirm('¿Seguro que deseas eliminar esta conversación?')) return;
                      try {
                        const result = await supportApi.remove(selected.id);
                        notify({ kind: 'success', message: result.message });
                        setSelected(null);
                        setMessages([]);
                        await load();
                      } catch (error) {
                        notify({ kind: 'error', message: getFormError(error) });
                      }
                    }}
                  >
                    Eliminar chat
                  </button>
                )}
              </div>
            </div>
            <div className={styles.messages}>
              {messages.map((m) => (
                <article
                  key={m.id}
                  className={m.sender === 'agent' ? styles.agentMessage : styles.customerMessage}
                >
                  <b>{m.senderName}</b>
                  <p>{m.message}</p>
                  <small>{new Date(m.createdAt).toLocaleString('es-BO')}</small>
                </article>
              ))}
            </div>
            {closed ? (
              <div className={styles.closed}>
                Este caso está cerrado. Puedes abrir uno nuevo si necesitas más ayuda.
              </div>
            ) : (
              (!agent || selected.assignedAgentId) && (
                <form className={styles.composer} onSubmit={send}>
                  <input
                    name="message"
                    placeholder="Escribe un mensaje…"
                    autoComplete="off"
                    required
                  />
                  <button type="submit" className={styles.primary} aria-label="Enviar">
                    <Send />
                  </button>
                </form>
              )
            )}
          </>
        )}
      </section>
      {creating && (
        <div className={styles.backdrop}>
          <form className={styles.modal} onSubmit={create}>
            <header>
              <div>
                <h2>Nueva consulta</h2>
                <p>Describe el problema para que soporte pueda ayudarte.</p>
              </div>
              <button type="button" onClick={() => setCreating(false)} aria-label="Cerrar">
                <X />
              </button>
            </header>
            <label>
              Asunto
              <input name="subject" minLength={4} required />
            </label>
            <label>
              Categoría
              <select name="category">
                <option>Consulta general</option>
                <option>Problema técnico</option>
                <option>Cuenta y acceso</option>
                <option>Facturación</option>
              </select>
            </label>
            <label>
              Prioridad
              <select name="priority" defaultValue="MEDIUM">
                <option value="LOW">Baja</option>
                <option value="MEDIUM">Media</option>
                <option value="HIGH">Alta</option>
                <option value="CRITICAL">Crítica</option>
              </select>
            </label>
            <label>
              Detalle
              <textarea name="message" rows={5} minLength={5} required />
            </label>
            <footer>
              <button type="button" className={styles.cancel} onClick={() => setCreating(false)}>
                Cancelar
              </button>
              <button type="submit" className={styles.primary}>
                Enviar consulta
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
