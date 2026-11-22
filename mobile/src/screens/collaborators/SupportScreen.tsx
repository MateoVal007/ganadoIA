import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
} from 'react-native';
import { CheckCircle2, X, Send, Headphones } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { type SupportMessage, type SupportTicket } from '../../models/support.model';
import { supportApi } from '../../controllers/support.controller';
import { getFormError } from '../../models/api-error.model';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Notice } from '../../components/ui/Notice';
import { text, num } from '../../utils/format';
import { spacing, radius } from '../../theme/tokens';

import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../../components/ui/AppAlert';

const statusLabels: Record<string, string> = {
  NEW: 'Nuevo',
  IN_REVIEW: 'En atención',
  WAITING_RESPONSE: 'Esperando respuesta',
  RESOLVED: 'Resuelto',
  CLOSED: 'Cerrado',
};
const priorities: Array<{ value: string; label: string }> = [
  { value: 'LOW', label: 'Baja' },
  { value: 'MEDIUM', label: 'Media' },
  { value: 'HIGH', label: 'Alta' },
  { value: 'CRITICAL', label: 'Crítica' },
];
const categories = ['Consulta general', 'Problema técnico', 'Cuenta y acceso', 'Facturación'];

/** Centro de soporte del cliente (owner y colaboradores). */
export function SupportScreen() {
  const { data } = useOwnerData();
  return <SupportCenter ranchId={data ? num(data.context?.ranchId) : 0} />;
}

/** Bandeja de casos del agente de soporte, igual que el panel de soporte de la web. */
export function SupportInboxScreen() {
  return <SupportCenter agent />;
}

function SupportCenter({ agent = false, ranchId = 0 }: { agent?: boolean; ranchId?: number }) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const keyboard = useKeyboardHeight();
  const { token } = useAuth();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [creating, setCreating] = useState(false);
  const [messageDraft, setMessageDraft] = useState('');

  const load = useCallback(() => {
    if (!token) return;
    supportApi
      .tickets(token)
      .then((result) => {
        setTickets(result.tickets);
        setSelected((current) =>
          current ? (result.tickets.find((t) => t.id === current.id) ?? null) : current,
        );
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 8000);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    if (!token || !selected) {
      setMessages([]);
      return;
    }
    supportApi
      .messages(token, selected.id)
      .then(setMessages)
      .catch(() => {});
  }, [token, selected]);

  const closed = selected ? ['RESOLVED', 'CLOSED'].includes(selected.status) : false;
  // El agente escribe y cierra solo los casos que aceptó.
  const canReply = !!selected && (!agent || Boolean(selected.assignedAgentId));

  const acceptTicket = async () => {
    if (!token || !selected) return;
    try {
      const result = await supportApi.accept(token, selected.id);
      Alert.alert('Listo', result.message);
      load();
    } catch (caught) {
      Alert.alert('Error', getFormError(caught));
    }
  };

  const sendMessage = async () => {
    if (!token || !selected || !messageDraft.trim()) return;
    try {
      await supportApi.send(token, selected.id, messageDraft.trim());
      setMessageDraft('');
      load();
      supportApi
        .messages(token, selected.id)
        .then(setMessages)
        .catch(() => {});
    } catch (caught) {
      Alert.alert('Error', getFormError(caught));
    }
  };

  const closeTicket = () => {
    if (!token || !selected) return;
    Alert.alert('Cerrar caso', '¿Seguro que quieres cerrar este caso?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar caso',
        style: 'destructive',
        onPress: async () => {
          try {
            await supportApi.close(token, selected.id);
            load();
          } catch (caught) {
            Alert.alert('Error', getFormError(caught));
          }
        },
      },
    ]);
  };

  const removeTicket = () => {
    if (!token || !selected) return;
    Alert.alert('Eliminar chat', '¿Seguro que deseas eliminar esta conversación?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await supportApi.remove(token, selected.id);
            setSelected(null);
            load();
          } catch (caught) {
            Alert.alert('Error', getFormError(caught));
          }
        },
      },
    ]);
  };

  if (selected) {
    return (
      <View style={[styles.page, { paddingBottom: keyboard }]}>
        <View style={styles.chatHeader}>
          <Pressable onPress={() => setSelected(null)} hitSlop={8}>
            <Text style={styles.backLink}>
              {agent ? '← Bandeja de soporte' : '← Mis consultas'}
            </Text>
          </Pressable>
          <Text style={typography.h2}>{selected.subject}</Text>
          <Text style={styles.chatMeta}>
            {agent
              ? `${selected.customer} · ${selected.customerEmail}`
              : `Prioridad ${priorities.find((p) => p.value === selected.priority)?.label ?? selected.priority}`}
          </Text>
          {agent && !selected.assignedAgentId && (
            <Button label="Aceptar caso" icon={CheckCircle2} onPress={() => void acceptTicket()} />
          )}
          {!closed && canReply && (
            <Button label="Cerrar caso" variant="secondary" onPress={closeTicket} />
          )}
          {closed && <Button label="Eliminar chat" variant="secondary" onPress={removeTicket} />}
        </View>
        <FlatList
          data={messages}
          keyExtractor={(m) => text(m.id)}
          contentContainerStyle={styles.messages}
          renderItem={({ item: m }) => {
            const isCustomer = m.sender !== 'agent';
            return (
              <View
                style={[styles.message, isCustomer ? styles.customerMessage : styles.agentMessage]}
              >
                <Text style={[styles.messageAuthor, isCustomer && styles.messageTextLight]}>
                  {m.senderName}
                </Text>
                <Text style={[styles.messageBody, isCustomer && styles.messageTextLight]}>
                  {m.message}
                </Text>
              </View>
            );
          }}
        />
        {closed ? (
          <Text style={styles.closedNote}>
            Este caso está cerrado. Puedes abrir uno nuevo si necesitas más ayuda.
          </Text>
        ) : !canReply ? null : (
          <View style={styles.composer}>
            <TextInput
              style={styles.composerInput}
              value={messageDraft}
              onChangeText={setMessageDraft}
              placeholder="Escribe un mensaje…"
              placeholderTextColor={colors.muted}
            />
            <Pressable style={styles.sendButton} onPress={sendMessage} hitSlop={8}>
              <Send size={20} color={colors.onPrimary} />
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.listHeader}>
          <Text style={typography.h1}>{agent ? 'Bandeja de soporte' : 'Mis consultas'}</Text>
          <Text style={styles.ticketMeta}>
            {agent
              ? 'Casos disponibles y asignados a ti.'
              : 'Abre una consulta y conversa con soporte.'}
          </Text>
          {!agent && <Button label="Nueva consulta" onPress={() => setCreating(true)} />}
        </View>
        {tickets.length ? (
          tickets.map((t) => (
            <Pressable key={t.id} onPress={() => setSelected(t)}>
              <Card style={styles.ticketCard}>
                <Text style={styles.ticketSubject}>{t.subject}</Text>
                <Text style={styles.ticketMeta}>
                  {t.ticketNumber} · {t.organization}
                </Text>
                <Text style={styles.ticketStatus}>{statusLabels[t.status] ?? t.status}</Text>
              </Card>
            </Pressable>
          ))
        ) : (
          <Card style={styles.emptyCard}>
            <Headphones size={24} color={colors.muted} />
            <Text style={styles.emptyTitle}>No hay consultas</Text>
            <Text style={styles.emptyText}>
              {agent
                ? 'Los nuevos casos aparecerán aquí.'
                : 'Cuando necesites ayuda, abre una nueva consulta.'}
            </Text>
          </Card>
        )}
      </ScrollView>

      <NewTicketModal
        visible={creating}
        onClose={() => setCreating(false)}
        ranchId={ranchId}
        token={token}
        onCreated={() => {
          setCreating(false);
          load();
        }}
      />
    </View>
  );
}

function NewTicketModal({
  visible,
  onClose,
  ranchId,
  token,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  ranchId: number;
  token: string | null;
  onCreated: () => void;
}) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [priority, setPriority] = useState('MEDIUM');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const submit = async () => {
    if (!token) return;
    if (subject.trim().length < 4 || message.trim().length < 5) {
      setNotice({
        kind: 'error',
        message: 'Completa asunto (mín. 4) y detalle (mín. 5 caracteres).',
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await supportApi.create(token, {
        ranchId,
        subject: subject.trim(),
        category,
        priority,
        message: message.trim(),
      });
      setSubject('');
      setMessage('');
      onCreated();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScrollView style={styles.modalPage} contentContainerStyle={styles.modalContent}>
        <View style={styles.modalHeader}>
          <Text style={typography.h1}>Nueva consulta</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <X size={22} color={colors.text} />
          </Pressable>
        </View>
        <Text style={[typography.body, { color: colors.muted }]}>
          Describe el problema para que soporte pueda ayudarte.
        </Text>
        {notice && <Notice kind={notice.kind} message={notice.message} />}
        <TextField label="Asunto" value={subject} onChangeText={setSubject} />
        <View style={{ gap: spacing.s1 }}>
          <Text style={styles.label}>Categoría</Text>
          <View style={styles.chipRow}>
            {categories.map((item) => (
              <Pressable
                key={item}
                onPress={() => setCategory(item)}
                style={[styles.chip, category === item && styles.chipActive]}
              >
                <Text style={category === item ? styles.chipTextActive : styles.chipText}>
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ gap: spacing.s1 }}>
          <Text style={styles.label}>Prioridad</Text>
          <View style={styles.chipRow}>
            {priorities.map((item) => (
              <Pressable
                key={item.value}
                onPress={() => setPriority(item.value)}
                style={[styles.chip, priority === item.value && styles.chipActive]}
              >
                <Text style={priority === item.value ? styles.chipTextActive : styles.chipText}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <TextField
          label="Detalle"
          value={message}
          onChangeText={setMessage}
          multiline
          numberOfLines={5}
        />
        <Button
          label={saving ? 'Enviando…' : 'Enviar consulta'}
          onPress={submit}
          disabled={saving}
        />
      </ScrollView>
    </Modal>
  );
}

const makeStyles = ({ colors, ui, bottomInset }: AppTheme) =>
  StyleSheet.create({
    page: ui.page,
    content: { ...ui.content },
    listHeader: { gap: spacing.s3 },
    ticketCard: { gap: spacing.s1 },
    ticketSubject: { fontSize: 15, fontWeight: '700', color: colors.text },
    ticketMeta: { fontSize: 12, color: colors.muted },
    ticketStatus: { fontSize: 12, fontWeight: '700', color: colors.green700 },
    emptyCard: { alignItems: 'center', gap: spacing.s2, paddingVertical: spacing.s5 },
    emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    emptyText: { fontSize: 13, color: colors.muted, textAlign: 'center' },
    chatHeader: {
      padding: spacing.s4,
      gap: spacing.s2,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backLink: { color: colors.green700, fontWeight: '700' },
    chatMeta: { fontSize: 13, color: colors.muted },
    messages: { padding: spacing.s4, gap: spacing.s2 },
    message: { maxWidth: '85%', borderRadius: radius.sm, padding: spacing.s3, gap: 2 },
    customerMessage: { backgroundColor: colors.green600, alignSelf: 'flex-end' },
    agentMessage: { backgroundColor: colors.surfaceMuted, alignSelf: 'flex-start' },
    messageAuthor: { fontSize: 11, fontWeight: '700', color: colors.muted },
    messageBody: { fontSize: 14, color: colors.text },
    messageTextLight: { color: colors.onPrimary },
    closedNote: { padding: spacing.s4, color: colors.muted, fontSize: 13, textAlign: 'center' },
    composer: {
      flexDirection: 'row',
      gap: spacing.s2,
      padding: spacing.s4,
      paddingBottom: spacing.s4 + bottomInset,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    composerInput: {
      flex: 1,
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.s3,
      color: colors.text,
    },
    sendButton: {
      width: 48,
      height: 48,
      borderRadius: radius.sm,
      backgroundColor: colors.green600,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalPage: ui.modalPage,
    modalContent: ui.modalContent,
    modalHeader: {
      ...ui.modalHeader,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    label: { fontSize: 14, fontWeight: '600', color: colors.text },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 },
    chip: {
      minHeight: 44,
      paddingHorizontal: spacing.s3,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'center',
    },
    chipActive: { backgroundColor: colors.green600, borderColor: colors.green600 },
    chipText: { color: colors.text, fontWeight: '600' },
    chipTextActive: { color: colors.onPrimary, fontWeight: '700' },
  });
