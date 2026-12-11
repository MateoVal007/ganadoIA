import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Bot,
  CheckCircle2,
  Inbox,
  LoaderCircle,
  RotateCcw,
  Send,
  UserRoundCheck,
  WifiOff,
} from 'lucide-react';
import {
  chatApi,
  type ChatConversation,
  type ChatDerivation,
  type ChatMessage,
  type ChatReport,
} from '../../controllers/chat.controller';
import { getFormError } from '../../controllers/form-error.controller';
import type { FeedbackNotice } from './FeedbackToast';
import styles from './ChatAssistant.module.css';

const suggestions = [
  '¿Cuántas vacas hay en cada zona?',
  '¿Qué vacunas tienen próxima dosis esta semana?',
  '¿Qué productos del inventario tienen stock bajo?',
  '¿Cuál es el peso promedio del ganado?',
];
// El socio solo consulta: nunca recibe preguntas derivadas.
const responderRoles = ['Propietario', 'Co-Propietario', 'Veterinario', 'Colaborador'];
const reportDate = (value: string) =>
  new Date(value).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
const time = (value: string) =>
  new Intl.DateTimeFormat('es-BO', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(value),
  );

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

export function ChatAssistant({
  ranchId,
  notify,
}: {
  ranchId?: number;
  notify: (n: FeedbackNotice) => void;
}) {
  // Foto de un reporte abierta en grande.
  const [preview, setPreview] = useState<ChatReport | null>(null);
  useEffect(() => {
    if (!preview) return;
    const close = (event: KeyboardEvent) => event.key === 'Escape' && setPreview(null);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [preview]);
  const online = useOnline();
  const [conversation, setConversation] = useState<ChatConversation | null>(null),
    [inbox, setInbox] = useState<ChatDerivation[]>([]),
    [draft, setDraft] = useState(''),
    [pending, setPending] = useState<string | null>(null),
    [loading, setLoading] = useState(true);
  const messagesRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!ranchId) return;
    try {
      const [current, derivations] = await Promise.all([
        chatApi.conversation(ranchId),
        chatApi.inbox(ranchId),
      ]);
      setConversation(current);
      setInbox(derivations);
    } catch (e) {
      notify({ kind: 'error', message: getFormError(e) });
    } finally {
      setLoading(false);
    }
  }, [ranchId, notify]);

  useEffect(() => {
    setLoading(true);
    void load();
    // Las respuestas de los responsables llegan sin recargar la página.
    const timer = window.setInterval(() => {
      if (navigator.onLine) void load();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const messageCount = conversation?.messages.length ?? 0;
  useEffect(() => {
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' });
  }, [messageCount, pending]);

  async function ask(question: string) {
    const text = question.trim();
    if (!ranchId || !text || pending) return;
    setPending(text);
    setDraft('');
    try {
      setConversation(await chatApi.ask(ranchId, text));
    } catch (e) {
      setDraft(text);
      notify({ kind: 'error', message: getFormError(e) });
    } finally {
      setPending(null);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(draft);
  }
  async function derive(message: ChatMessage) {
    if (!ranchId) return;
    try {
      const result = await chatApi.derive(ranchId, message.id);
      setConversation(result.conversation);
      notify({ kind: 'success', message: result.message });
    } catch (e) {
      notify({ kind: 'error', message: getFormError(e) });
    }
  }
  async function clear() {
    if (!ranchId || !window.confirm('¿Deseas empezar una conversación nueva?')) return;
    try {
      await chatApi.clear(ranchId);
      await load();
    } catch (e) {
      notify({ kind: 'error', message: getFormError(e) });
    }
  }
  async function answer(event: FormEvent<HTMLFormElement>, derivation: ChatDerivation) {
    event.preventDefault();
    if (!ranchId) return;
    const form = event.currentTarget,
      text = String(new FormData(form).get('answer') ?? '').trim();
    if (!text) return;
    try {
      const result = await chatApi.answer(ranchId, derivation.id, text);
      notify({ kind: 'success', message: result.message });
      form.reset();
      await load();
    } catch (e) {
      notify({ kind: 'error', message: getFormError(e) });
    }
  }

  if (!ranchId)
    return (
      <section className={styles.panel}>
        <div className={styles.empty}>
          <Bot />
          <b>Selecciona un rancho</b>
          <span>El asistente responde con los datos del rancho activo.</span>
        </div>
      </section>
    );

  const usage = conversation?.usage;
  const unlimited = usage?.limit === -1;
  const exhausted = Boolean(usage && usage.limit >= 0 && usage.used >= usage.limit);
  const blocked = !online || !conversation?.configured || exhausted;
  const showInbox = conversation && responderRoles.includes(conversation.role);
  const pendingInbox = inbox.filter((d) => d.status === 'PENDING').length;

  return (
    <div className={`${styles.layout} ${showInbox ? '' : styles.single}`}>
      <section className={styles.panel}>
        <header className={styles.header}>
          <div className={styles.title}>
            <span className={styles.avatar}>
              <Bot />
            </span>
            <div>
              <h2>Asistente GanadoIA</h2>
              <p>
                Responde con los datos de {conversation?.ranchName ?? 'tu rancho'}. No reemplaza el
                criterio del veterinario.
              </p>
            </div>
          </div>
          <div className={styles.actions}>
            {usage && (
              <span className={styles.usage} data-exhausted={exhausted}>
                {unlimited
                  ? 'Consultas ilimitadas'
                  : `${usage.used} / ${usage.limit} consultas este mes`}
              </span>
            )}
            {messageCount > 0 && (
              <button type="button" className={styles.ghost} onClick={() => void clear()}>
                <RotateCcw />
                Nueva conversación
              </button>
            )}
          </div>
        </header>
        {!online && (
          <div className={styles.banner}>
            <WifiOff />
            Sin conexión. El asistente necesita internet para responder.
          </div>
        )}
        {conversation && !conversation.configured && (
          <div className={styles.banner}>
            El asistente IA todavía no está configurado en el servidor.
          </div>
        )}
        <div className={styles.messages} ref={messagesRef}>
          {loading ? (
            <div className={styles.empty}>
              <LoaderCircle className={styles.spin} />
              Cargando…
            </div>
          ) : messageCount === 0 && !pending ? (
            <div className={styles.welcome}>
              <Bot />
              <b>¿Qué quieres saber de tu rancho?</b>
              <span>Pregunta por ganado, pesajes, vacunas, alimentación o inventario.</span>
              <div className={styles.suggestions}>
                {suggestions.map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    disabled={blocked}
                    onClick={() => void ask(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            conversation?.messages.map((message) => (
              <article key={message.id} className={styles[message.sender.toLowerCase()]}>
                {message.sender === 'RESPONSIBLE' && (
                  <b>
                    <UserRoundCheck />
                    Respuesta de {message.responderName ?? 'un responsable'}
                  </b>
                )}
                <p>{message.content}</p>
                {message.reports?.length ? (
                  <div className={styles.reports}>
                    {message.reports.map((report) => (
                      <figure key={report.id} className={styles.report}>
                        {report.imageData && (
                          <button
                            type="button"
                            className={styles.reportImage}
                            onClick={() => setPreview(report)}
                            aria-label="Ver foto del reporte en grande"
                          >
                            <img src={report.imageData} alt={report.description.slice(0, 120)} />
                          </button>
                        )}
                        <figcaption>
                          <strong>{report.author ?? 'Reporte de campo'}</strong>
                          <span>{reportDate(report.createdAt)}</span>
                          <p>{report.description}</p>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                ) : null}
                {message.sender === 'ASSISTANT' && message.canAnswer === false && (
                  <div className={styles.derivation}>
                    {message.derivationId ? (
                      <span data-status={message.derivationStatus}>
                        {message.derivationStatus === 'ANSWERED' ? <CheckCircle2 /> : <Inbox />}
                        {message.derivationStatus === 'ANSWERED'
                          ? 'Pregunta respondida'
                          : `Enviada a ${message.derivationTo ?? 'el responsable'} · pendiente`}
                      </span>
                    ) : (
                      <button type="button" onClick={() => void derive(message)}>
                        <Send />
                        Enviar pregunta al responsable
                      </button>
                    )}
                  </div>
                )}
                <small>{time(message.createdAt)}</small>
              </article>
            ))
          )}
          {pending && (
            <>
              <article className={styles.user}>
                <p>{pending}</p>
              </article>
              <article className={`${styles.assistant} ${styles.typing}`}>
                <LoaderCircle className={styles.spin} />
                Consultando los datos del rancho…
              </article>
            </>
          )}
        </div>
        <form className={styles.composer} onSubmit={submit}>
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={
              exhausted
                ? 'Alcanzaste el límite de consultas de tu plan'
                : 'Escribe tu pregunta sobre el rancho…'
            }
            maxLength={1000}
            disabled={blocked || Boolean(pending)}
            autoComplete="off"
          />
          <button
            type="submit"
            className={styles.primary}
            disabled={blocked || Boolean(pending) || draft.trim().length < 2}
            aria-label="Enviar pregunta"
          >
            <Send />
          </button>
        </form>
      </section>
      {showInbox && (
        <section className={styles.panel}>
          <header className={styles.header}>
            <div>
              <h2>Consultas para responder</h2>
              <p>
                {pendingInbox
                  ? `${pendingInbox} pregunta(s) esperan tu respuesta.`
                  : 'Preguntas que el asistente no pudo resolver y te enviaron.'}
              </p>
            </div>
          </header>
          <div className={styles.inbox}>
            {inbox.length === 0 ? (
              <div className={styles.empty}>
                <Inbox />
                <b>Sin consultas</b>
                <span>Cuando alguien te derive una pregunta aparecerá aquí.</span>
              </div>
            ) : (
              inbox.map((derivation) => (
                <article key={derivation.id} data-status={derivation.status}>
                  <small>
                    {derivation.askedBy} · {time(derivation.createdAt)}
                  </small>
                  <p>{derivation.question}</p>
                  {derivation.status === 'ANSWERED' ? (
                    <div className={styles.answered}>
                      <CheckCircle2 />
                      <span>
                        <b>Tu respuesta:</b> {derivation.answer}
                      </span>
                    </div>
                  ) : (
                    <form onSubmit={(event) => void answer(event, derivation)}>
                      <textarea
                        name="answer"
                        rows={2}
                        minLength={2}
                        maxLength={2000}
                        placeholder="Escribe la respuesta…"
                        required
                      />
                      <button type="submit" className={styles.primary}>
                        <Send />
                        Responder
                      </button>
                    </form>
                  )}
                </article>
              ))
            )}
          </div>
        </section>
      )}
      {preview?.imageData && (
        <div
          className={styles.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label="Foto del reporte de campo"
          onClick={() => setPreview(null)}
        >
          <figure onClick={(event) => event.stopPropagation()}>
            <img src={preview.imageData} alt={preview.description.slice(0, 120)} />
            <figcaption>
              <strong>{preview.author ?? 'Reporte de campo'}</strong> ·{' '}
              {reportDate(preview.createdAt)}
              <p>{preview.description}</p>
            </figcaption>
            <button type="button" onClick={() => setPreview(null)}>
              Cerrar
            </button>
          </figure>
        </div>
      )}
    </div>
  );
}
