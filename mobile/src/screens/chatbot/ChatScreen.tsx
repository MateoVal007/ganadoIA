import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
} from 'react-native';
import { Bot, CheckCircle2, Inbox, RotateCcw, Send, UserRoundCheck } from 'lucide-react-native';
import { useOwnerData } from '../../context/OwnerDataContext';
import { useAuth } from '../../context/AuthContext';
import { type ChatConversation, type ChatDerivation, type ChatMessage, type ChatReport } from '../../models/chat.model';
import { chatApi } from '../../controllers/chat.controller';
import { ApiError, getFormError } from '../../models/api-error.model';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { num } from '../../utils/format';
import { radius, spacing } from '../../theme/tokens';

import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../../components/ui/AppAlert';

const suggestions = [
  '¿Cuántas vacas hay en cada zona?',
  '¿Qué vacunas tienen próxima dosis esta semana?',
  '¿Qué productos tienen stock bajo?',
  '¿Cuál es el peso promedio del ganado?',
];
// El socio solo consulta: nunca recibe preguntas derivadas.
const responderRoles = ['Propietario', 'Co-Propietario', 'Veterinario', 'Colaborador'];
const time = (value: string) =>
  new Intl.DateTimeFormat('es-BO', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(value),
  );
// Sin respuesta del servidor (fetch lanza TypeError) se asume que no hay conexión.
const errorMessage = (error: unknown) =>
  error instanceof ApiError
    ? getFormError(error)
    : 'Sin conexión. El asistente necesita internet para responder.';

export function ChatScreen() {
  const { colors } = useTheme();
  const keyboard = useKeyboardHeight();
  const styles = useThemedStyles(makeStyles);
  const { data } = useOwnerData();
  const { token } = useAuth();
  const ranchId = data?.context ? num(data.context.ranchId) : 0;
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [inbox, setInbox] = useState<ChatDerivation[]>([]);
  const [tab, setTab] = useState<'chat' | 'inbox'>('chat');
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const load = useCallback(() => {
    if (!token || !ranchId) return;
    Promise.all([chatApi.conversation(token, ranchId), chatApi.inbox(token, ranchId)])
      .then(([current, derivations]) => {
        setConversation(current);
        setInbox(derivations);
        setOffline(false);
      })
      .catch((error) => setOffline(!(error instanceof ApiError)));
  }, [token, ranchId]);

  useEffect(() => {
    load();
    // Las respuestas de los responsables llegan sin recargar la pantalla.
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, [load]);

  const ask = async (question: string) => {
    const message = question.trim();
    if (!token || !ranchId || message.length < 2 || pending) return;
    setPending(message);
    setDraft('');
    try {
      setConversation(await chatApi.ask(token, ranchId, message));
      setOffline(false);
    } catch (error) {
      setDraft(message);
      if (!(error instanceof ApiError)) setOffline(true);
      Alert.alert('Asistente IA', errorMessage(error));
    } finally {
      setPending(null);
    }
  };

  const derive = async (message: ChatMessage) => {
    if (!token) return;
    try {
      const result = await chatApi.derive(token, ranchId, message.id);
      setConversation(result.conversation);
      Alert.alert('Pregunta enviada', result.message);
    } catch (error) {
      Alert.alert('Asistente IA', errorMessage(error));
    }
  };

  const clear = () => {
    if (!token) return;
    Alert.alert('Nueva conversación', '¿Deseas empezar una conversación nueva?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Empezar',
        onPress: async () => {
          try {
            await chatApi.clear(token, ranchId);
            load();
          } catch (error) {
            Alert.alert('Asistente IA', errorMessage(error));
          }
        },
      },
    ]);
  };

  if (!ranchId)
    return (
      <View style={[styles.page, styles.center]}>
        <Bot size={36} color={colors.green600} />
        <Text style={styles.emptyTitle}>Selecciona un rancho</Text>
        <Text style={styles.emptyText}>El asistente responde con los datos del rancho activo.</Text>
      </View>
    );

  const usage = conversation?.usage;
  const exhausted = Boolean(usage && usage.limit >= 0 && usage.used >= usage.limit);
  const blocked = offline || !conversation?.configured || exhausted || Boolean(pending);
  const canRespond = conversation ? responderRoles.includes(conversation.role) : false;
  const pendingInbox = inbox.filter((item) => item.status === 'PENDING').length;
  const messages = conversation?.messages ?? [];

  return (
    <View style={[styles.page, { paddingBottom: keyboard }]}>
      <View style={styles.toolbar}>
        {usage && (
          <Text style={[styles.usage, exhausted && styles.usageExhausted]}>
            {usage.limit === -1
              ? 'Consultas ilimitadas'
              : `${usage.used} / ${usage.limit} consultas este mes`}
          </Text>
        )}
        {messages.length > 0 && tab === 'chat' && (
          <Pressable style={styles.iconButton} onPress={clear} hitSlop={8}>
            <RotateCcw size={18} color={colors.text} />
          </Pressable>
        )}
      </View>
      {canRespond && (
        <View style={styles.tabs}>
          {(['chat', 'inbox'] as const).map((item) => (
            <Pressable
              key={item}
              style={[styles.tab, tab === item && styles.tabActive]}
              onPress={() => setTab(item)}
            >
              <Text style={tab === item ? styles.tabTextActive : styles.tabText}>
                {item === 'chat'
                  ? 'Asistente'
                  : `Para responder${pendingInbox ? ` (${pendingInbox})` : ''}`}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {offline && (
        <Text style={styles.banner}>
          Sin conexión. El asistente necesita internet para responder.
        </Text>
      )}
      {conversation && !conversation.configured && (
        <Text style={styles.banner}>
          El asistente IA todavía no está configurado en el servidor.
        </Text>
      )}

      {tab === 'inbox' ? (
        <InboxList items={inbox} token={token} ranchId={ranchId} onAnswered={load} />
      ) : (
        <>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(message) => String(message.id)}
            contentContainerStyle={styles.messages}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              pending ? null : (
                <View style={styles.welcome}>
                  <Bot size={36} color={colors.green600} />
                  <Text style={styles.emptyTitle}>¿Qué quieres saber de tu rancho?</Text>
                  <Text style={styles.emptyText}>
                    Pregunta por ganado, pesajes, vacunas, alimentación o inventario.
                  </Text>
                  {suggestions.map((suggestion) => (
                    <Pressable
                      key={suggestion}
                      style={[styles.suggestion, blocked && styles.disabled]}
                      disabled={blocked}
                      onPress={() => ask(suggestion)}
                    >
                      <Text style={styles.suggestionText}>{suggestion}</Text>
                    </Pressable>
                  ))}
                </View>
              )
            }
            ListFooterComponent={
              pending ? (
                <View style={{ gap: spacing.s2 }}>
                  <View style={[styles.message, styles.userMessage]}>
                    <Text style={[styles.messageBody, styles.lightText]}>{pending}</Text>
                  </View>
                  <View style={[styles.message, styles.assistantMessage, styles.typing]}>
                    <ActivityIndicator size="small" color={colors.green600} />
                    <Text style={styles.messageMeta}>Consultando los datos del rancho…</Text>
                  </View>
                </View>
              ) : null
            }
            renderItem={({ item }) => <MessageBubble message={item} onDerive={derive} />}
          />
          <View style={styles.composer}>
            <TextInput
              style={styles.composerInput}
              value={draft}
              onChangeText={setDraft}
              placeholder={exhausted ? 'Alcanzaste el límite de tu plan' : 'Escribe tu pregunta…'}
              placeholderTextColor={colors.muted}
              editable={!blocked}
              maxLength={1000}
              onSubmitEditing={() => ask(draft)}
              returnKeyType="send"
            />
            <Pressable
              style={[styles.sendButton, (blocked || draft.trim().length < 2) && styles.disabled]}
              disabled={blocked || draft.trim().length < 2}
              onPress={() => ask(draft)}
              hitSlop={8}
            >
              <Send size={20} color={colors.onPrimary} />
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

function MessageBubble({
  message,
  onDerive,
}: {
  message: ChatMessage;
  onDerive: (message: ChatMessage) => void;
}) {
  const { colors, status } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isUser = message.sender === 'USER';
  const [preview, setPreview] = useState<ChatReport | null>(null);
  return (
    <View
      style={[
        styles.message,
        isUser ? styles.userMessage : styles.assistantMessage,
        message.sender === 'RESPONSIBLE' && styles.responsibleMessage,
      ]}
    >
      {message.sender === 'RESPONSIBLE' && (
        <View style={styles.row}>
          <UserRoundCheck size={14} color={status.info.fg} />
          <Text style={styles.responsibleName}>
            Respuesta de {message.responderName ?? 'un responsable'}
          </Text>
        </View>
      )}
      <Text style={[styles.messageBody, isUser && styles.lightText]}>{message.content}</Text>
      {message.reports?.map((report) => (
        <View key={report.id} style={styles.report}>
          {report.imageData ? (
            <Pressable
              onPress={() => setPreview(report)}
              accessibilityRole="imagebutton"
              accessibilityLabel="Ver foto del reporte en grande"
            >
              <Image source={{ uri: report.imageData }} style={styles.reportImage} />
            </Pressable>
          ) : null}
          <View style={styles.reportBody}>
            <Text style={styles.reportAuthor}>{report.author ?? 'Reporte de campo'}</Text>
            <Text style={styles.reportDate}>{reportDate(report.createdAt)}</Text>
            <Text style={styles.reportText}>{report.description}</Text>
          </View>
        </View>
      ))}
      <Modal
        visible={Boolean(preview)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreview(null)}
      >
        <Pressable style={styles.lightbox} onPress={() => setPreview(null)}>
          {preview?.imageData ? (
            <Image
              source={{ uri: preview.imageData }}
              style={styles.lightboxImage}
              resizeMode="contain"
            />
          ) : null}
          <Text style={styles.lightboxText}>{preview?.description}</Text>
          <Text style={styles.lightboxHint}>Toca para cerrar</Text>
        </Pressable>
      </Modal>
      {message.sender === 'ASSISTANT' &&
        message.canAnswer === false &&
        (message.derivationId ? (
          <View
            style={[styles.badge, message.derivationStatus === 'ANSWERED' && styles.badgeAnswered]}
          >
            {message.derivationStatus === 'ANSWERED' ? (
              <CheckCircle2 size={14} color={status.success.fg} />
            ) : (
              <Inbox size={14} color={status.warning.fg} />
            )}
            <Text
              style={[
                styles.badgeText,
                message.derivationStatus === 'ANSWERED' && { color: status.success.fg },
              ]}
            >
              {message.derivationStatus === 'ANSWERED'
                ? 'Pregunta respondida'
                : `Enviada a ${message.derivationTo ?? 'el responsable'}`}
            </Text>
          </View>
        ) : (
          <Pressable style={styles.deriveButton} onPress={() => onDerive(message)}>
            <Send size={14} color={colors.green700} />
            <Text style={styles.deriveText}>Enviar pregunta al responsable</Text>
          </Pressable>
        ))}
      <Text style={[styles.messageMeta, isUser && styles.lightMeta]}>
        {time(message.createdAt)}
      </Text>
    </View>
  );
}

function InboxList({
  items,
  token,
  ranchId,
  onAnswered,
}: {
  items: ChatDerivation[];
  token: string | null;
  ranchId: number;
  onAnswered: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState<number | null>(null);

  const answer = async (item: ChatDerivation) => {
    const value = (drafts[item.id] ?? '').trim();
    if (!token || value.length < 2) return;
    setSaving(item.id);
    try {
      const result = await chatApi.answer(token, ranchId, item.id, value);
      setDrafts((current) => ({ ...current, [item.id]: '' }));
      Alert.alert('Respuesta enviada', result.message);
      onAnswered();
    } catch (error) {
      Alert.alert('Asistente IA', errorMessage(error));
    } finally {
      setSaving(null);
    }
  };

  if (!items.length)
    return (
      <View style={[styles.page, styles.center]}>
        <Inbox size={36} color={colors.green600} />
        <Text style={styles.emptyTitle}>Sin consultas</Text>
        <Text style={styles.emptyText}>Cuando alguien te derive una pregunta aparecerá aquí.</Text>
      </View>
    );

  return (
    <ScrollView contentContainerStyle={styles.inbox} keyboardShouldPersistTaps="handled">
      {items.map((item) => (
        <Card
          key={item.id}
          style={[styles.inboxCard, item.status === 'ANSWERED' && styles.inboxAnswered]}
        >
          <Text style={styles.messageMeta}>
            {item.askedBy} · {time(item.createdAt)}
          </Text>
          <Text style={styles.inboxQuestion}>{item.question}</Text>
          {item.status === 'ANSWERED' ? (
            <Text style={styles.messageBody}>
              <Text style={{ fontWeight: '700' }}>Tu respuesta: </Text>
              {item.answer}
            </Text>
          ) : (
            <>
              <TextInput
                style={styles.answerInput}
                value={drafts[item.id] ?? ''}
                onChangeText={(value) => setDrafts((current) => ({ ...current, [item.id]: value }))}
                placeholder="Escribe la respuesta…"
                placeholderTextColor={colors.muted}
                multiline
                maxLength={2000}
              />
              <Button
                label={saving === item.id ? 'Enviando…' : 'Responder'}
                onPress={() => answer(item)}
                disabled={saving === item.id}
              />
            </>
          )}
        </Card>
      ))}
    </ScrollView>
  );
}

const reportDate = (value: string) =>
  new Date(value).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });

const makeStyles = ({ colors, status, ui, bottomInset }: AppTheme) =>
  StyleSheet.create({
    report: {
      marginTop: spacing.s2,
      overflow: 'hidden',
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    reportImage: { width: '100%', aspectRatio: 4 / 3 },
    reportBody: { gap: 2, padding: spacing.s3 },
    reportAuthor: { fontSize: 13, fontWeight: '700', color: colors.text },
    reportDate: { fontSize: 12, color: colors.muted },
    reportText: { marginTop: 4, fontSize: 14, lineHeight: 20, color: colors.text },
    lightbox: {
      flex: 1,
      justifyContent: 'center',
      gap: spacing.s3,
      padding: spacing.s4,
      backgroundColor: 'rgba(6,20,14,0.92)',
    },
    lightboxImage: { width: '100%', height: '70%' },
    lightboxText: { fontSize: 14, lineHeight: 20, color: '#ffffff' },
    lightboxHint: { textAlign: 'center', fontSize: 12, color: 'rgba(255,255,255,0.7)' },
    page: ui.page,
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.s5,
      gap: spacing.s2,
    },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.s2,
      paddingHorizontal: spacing.s4,
      paddingTop: spacing.s3,
    },
    usage: {
      paddingHorizontal: spacing.s3,
      paddingVertical: spacing.s1,
      borderRadius: 99,
      backgroundColor: colors.green100,
      color: colors.green800,
      fontSize: 13,
      fontWeight: '700',
      overflow: 'hidden',
    },
    usageExhausted: { backgroundColor: status.danger.bg, color: status.danger.fg },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    tabs: {
      flexDirection: 'row',
      gap: spacing.s2,
      paddingHorizontal: spacing.s4,
      paddingTop: spacing.s3,
    },
    tab: {
      flex: 1,
      minHeight: 40,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabActive: { backgroundColor: colors.green600, borderColor: colors.green600 },
    tabText: { color: colors.text, fontWeight: '600' },
    tabTextActive: { color: colors.onPrimary, fontWeight: '700' },
    banner: {
      marginHorizontal: spacing.s4,
      marginTop: spacing.s3,
      padding: spacing.s3,
      borderRadius: radius.sm,
      backgroundColor: status.warning.bg,
      color: status.warning.fg,
      fontWeight: '700',
      overflow: 'hidden',
    },
    messages: { flexGrow: 1, padding: spacing.s4, gap: spacing.s2 },
    welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.s2 },
    emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, textAlign: 'center' },
    emptyText: { fontSize: 13, color: colors.muted, textAlign: 'center' },
    suggestion: {
      alignSelf: 'stretch',
      minHeight: 44,
      paddingHorizontal: spacing.s3,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      justifyContent: 'center',
    },
    suggestionText: { color: colors.text, fontSize: 14 },
    message: { maxWidth: '88%', borderRadius: radius.md, padding: spacing.s3, gap: spacing.s1 },
    userMessage: { alignSelf: 'flex-end', backgroundColor: colors.green600 },
    assistantMessage: {
      alignSelf: 'flex-start',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    responsibleMessage: { borderLeftWidth: 4, borderLeftColor: status.info.fg },
    typing: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2 },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s1 },
    responsibleName: { fontSize: 12, fontWeight: '700', color: status.info.fg },
    messageBody: { fontSize: 15, lineHeight: 21, color: colors.text },
    messageMeta: { fontSize: 11, color: colors.muted },
    lightText: { color: colors.onPrimary },
    lightMeta: { color: colors.green100 },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.s1,
      paddingHorizontal: spacing.s2,
      paddingVertical: spacing.s1,
      borderRadius: 99,
      backgroundColor: status.warning.bg,
    },
    badgeAnswered: { backgroundColor: status.success.bg },
    badgeText: { fontSize: 12, fontWeight: '700', color: status.warning.fg },
    deriveButton: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.s1,
      minHeight: 40,
      paddingHorizontal: spacing.s3,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.green600,
    },
    deriveText: { color: colors.green700, fontWeight: '700', fontSize: 13 },
    composer: {
      flexDirection: 'row',
      gap: spacing.s2,
      padding: spacing.s4,
      paddingBottom: spacing.s4 + bottomInset,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    composerInput: {
      flex: 1,
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.s3,
      color: colors.text,
      backgroundColor: colors.surfaceMuted,
    },
    sendButton: {
      width: 48,
      height: 48,
      borderRadius: radius.sm,
      backgroundColor: colors.green600,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: { opacity: 0.5 },
    inbox: { padding: spacing.s4, gap: spacing.s3 },
    inboxCard: { gap: spacing.s2, borderLeftWidth: 4, borderLeftColor: '#e0a800' },
    inboxAnswered: { borderLeftColor: colors.green600 },
    inboxQuestion: { fontSize: 15, fontWeight: '700', color: colors.text },
    answerInput: {
      minHeight: 72,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      padding: spacing.s3,
      color: colors.text,
      textAlignVertical: 'top',
    },
  });
