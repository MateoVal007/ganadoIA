import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LoaderCircle, MessageCircle, RefreshCw, Send, Trash2, Users } from 'lucide-react';
import {
  ranchChatApi,
  type RanchChatContact,
  type RanchChatMessage,
} from '../../controllers/ranch-chat.controller';
import { persistentSession } from '../../models/session.model';
import { getFormError } from '../../controllers/form-error.controller';
import styles from './RanchChat.module.css';

type Notice = { kind: 'success' | 'error'; message: string };
const initials = (contact: RanchChatContact) =>
  `${contact.firstName?.[0] ?? ''}${contact.lastName?.[0] ?? ''}`.toUpperCase() || '?';
const time = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('es-BO', { dateStyle: 'short', timeStyle: 'short' }).format(
        new Date(value),
      )
    : '';
const uniqueContacts = (contacts: RanchChatContact[]) => [
  ...new Map(contacts.map((contact) => [contact.id, contact])).values(),
];

export function RanchChat({
  ranchId,
  notify,
}: {
  ranchId?: number;
  notify: (notice: Notice) => void;
}) {
  const currentUserId = persistentSession.user()?.id;
  const [contacts, setContacts] = useState<RanchChatContact[]>([]);
  const [selected, setSelected] = useState<RanchChatContact | null>(null);
  const [messages, setMessages] = useState<RanchChatMessage[]>([]);
  const [ranchName, setRanchName] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const loadContacts = async (keepSelected = true) => {
    if (!ranchId) return;
    const result = await ranchChatApi.contacts(ranchId);
    const nextContacts = uniqueContacts(result.contacts);
    setContacts(nextContacts);
    setRanchName(result.ranchName);
    if (keepSelected && selected)
      setSelected(nextContacts.find((contact) => contact.id === selected.id) ?? null);
  };
  const loadConversation = async (contact: RanchChatContact) => {
    if (!ranchId) return;
    const result = await ranchChatApi.conversation(ranchId, contact.id);
    setMessages(result.messages);
  };

  useEffect(() => {
    setSelected(null);
    setMessages([]);
    setLoading(true);
    if (!ranchId) {
      setLoading(false);
      return;
    }
    ranchChatApi
      .contacts(ranchId)
      .then((result) => {
        setContacts(uniqueContacts(result.contacts));
        setRanchName(result.ranchName);
      })
      .catch((error) => notify({ kind: 'error', message: getFormError(error) }))
      .finally(() => setLoading(false));
  }, [ranchId, notify]);

  useEffect(() => {
    if (!selected || !ranchId) return;
    const refresh = () =>
      ranchChatApi
        .conversation(ranchId, selected.id)
        .then((result) => setMessages(result.messages));
    void refresh().catch((error) => notify({ kind: 'error', message: getFormError(error) }));
    const timer = window.setInterval(() => {
      void refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [ranchId, selected, notify]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !ranchId || sending) return;
    const form = event.currentTarget;
    const field = form.elements.namedItem('message') as HTMLTextAreaElement;
    const message = field.value.trim();
    if (!message) return;
    setSending(true);
    try {
      await ranchChatApi.send(ranchId, selected.id, message);
      field.value = '';
      await Promise.all([loadConversation(selected), loadContacts()]);
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSending(false);
    }
  };

  const clear = async () => {
    if (!selected || !ranchId) return;
    setSending(true);
    try {
      const result = await ranchChatApi.clear(ranchId, selected.id);
      setMessages([]);
      setConfirmClear(false);
      await loadContacts();
      notify({ kind: 'success', message: result.message });
    } catch (error) {
      notify({ kind: 'error', message: getFormError(error) });
    } finally {
      setSending(false);
    }
  };

  if (!ranchId) return <div className={styles.empty}>Selecciona un rancho para usar el chat.</div>;
  return (
    <section className={styles.chatShell} aria-label={`Chat del rancho ${ranchName}`}>
      <aside className={styles.contactsPanel}>
        <header>
          <div>
            <Users size={19} />
            <strong>Integrantes</strong>
          </div>
          <span>{ranchName}</span>
        </header>
        <div className={styles.contacts}>
          {loading ? (
            <div className={styles.empty}>
              <LoaderCircle className={styles.spin} /> Cargando integrantes…
            </div>
          ) : contacts.length ? (
            contacts.map((contact) => (
              <button
                type="button"
                key={contact.id}
                className={selected?.id === contact.id ? styles.contactActive : styles.contact}
                onClick={() => setSelected(contact)}
              >
                <span className={styles.avatar} aria-hidden="true">
                  {initials(contact)}
                  {contact.profileImageData && <img src={contact.profileImageData} alt="" />}
                </span>
                <span className={styles.contactCopy}>
                  <strong>
                    {contact.firstName} {contact.lastName}
                  </strong>
                  <small>{contact.lastMessage || contact.role}</small>
                </span>
                {contact.lastMessageAt && <time>{time(contact.lastMessageAt)}</time>}
              </button>
            ))
          ) : (
            <div className={styles.empty}>No hay otros integrantes vinculados a este rancho.</div>
          )}
        </div>
      </aside>
      <div className={styles.conversationPanel}>
        {selected ? (
          <>
            <header className={styles.conversationHeader}>
              <div>
                <strong>
                  {selected.firstName} {selected.lastName}
                </strong>
                <span>{selected.role}</span>
              </div>
              <div className={styles.headerActions}>
                <button
                  type="button"
                  title="Actualizar conversación"
                  aria-label="Actualizar conversación"
                  onClick={() => void loadConversation(selected)}
                >
                  <RefreshCw size={17} />
                </button>
                <button
                  type="button"
                  title="Vaciar conversación"
                  aria-label="Vaciar conversación"
                  disabled={!messages.length}
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </header>
            <div className={styles.messages} aria-live="polite">
              {messages.length ? (
                messages.map((message) => {
                  const own = message.senderUserId === currentUserId;
                  return (
                    <article
                      className={own ? styles.ownMessage : styles.peerMessage}
                      key={message.id}
                    >
                      <p>{message.message}</p>
                      <time>{time(message.createdAt)}</time>
                    </article>
                  );
                })
              ) : (
                <div className={styles.empty}>
                  <MessageCircle /> Inicia la conversación con un mensaje de texto.
                </div>
              )}
              <div ref={endRef} />
            </div>
            <form className={styles.composer} onSubmit={submit}>
              <label className={styles.srOnly} htmlFor="ranch-chat-message">
                Mensaje
              </label>
              <textarea
                id="ranch-chat-message"
                name="message"
                rows={1}
                maxLength={2000}
                placeholder="Escribe un mensaje"
                required
              />
              <button type="submit" disabled={sending}>
                {sending ? <LoaderCircle className={styles.spin} /> : <Send />}
                Enviar
              </button>
            </form>
          </>
        ) : (
          <div className={styles.empty}>
            <MessageCircle /> Selecciona un integrante para comenzar.
          </div>
        )}
      </div>
      {confirmClear && selected && (
        <div
          className={styles.confirmBackdrop}
          role="presentation"
          onMouseDown={() => !sending && setConfirmClear(false)}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-chat-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="clear-chat-title">Vaciar conversación</h2>
            <p>
              Se eliminarán definitivamente todos los mensajes con {selected.firstName} para ambos
              usuarios.
            </p>
            <footer>
              <button type="button" onClick={() => setConfirmClear(false)} disabled={sending}>
                Cancelar
              </button>
              <button
                type="button"
                className={styles.danger}
                onClick={() => void clear()}
                disabled={sending}
              >
                {sending ? <LoaderCircle className={styles.spin} /> : <Trash2 size={17} />} Vaciar
                conversación
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
