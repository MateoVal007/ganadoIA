import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MessageCircle, Send, Trash2 } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { useOwnerData } from '../../context/OwnerDataContext';
import { type RanchChatContact, type RanchChatMessage } from '../../models/ranch-chat.model';
import { ranchChatApi } from '../../controllers/ranch-chat.controller';
import { getFormError } from '../../models/api-error.model';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { radius, spacing } from '../../theme/tokens';
import { num } from '../../utils/format';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { useTheme, useThemedStyles, type AppTheme } from '../../theme/ThemeContext';
import { Alert } from '../../components/ui/AppAlert';

const initials = (contact: RanchChatContact) =>
  `${contact.firstName[0] ?? ''}${contact.lastName[0] ?? ''}`.toUpperCase() || '?';

export function RanchChatScreen() {
  const { colors, bottomInset } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const keyboard = useKeyboardHeight();
  const { user, token } = useAuth();
  const { data } = useOwnerData();
  const ranchId = num(data?.context?.ranchId);
  const [contacts, setContacts] = useState<RanchChatContact[]>([]);
  const [selected, setSelected] = useState<RanchChatContact | null>(null);
  const [messages, setMessages] = useState<RanchChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadContacts = async () => {
    if (!token || !ranchId) return;
    const result = await ranchChatApi.contacts(token, ranchId);
    setContacts(result.contacts);
  };
  const loadMessages = async (contact: RanchChatContact) => {
    if (!token || !ranchId) return;
    const result = await ranchChatApi.conversation(token, ranchId, contact.id);
    setMessages(result.messages);
  };

  useEffect(() => {
    setSelected(null);
    setMessages([]);
    setNotice(null);
    void loadContacts().catch((error) => setNotice(getFormError(error)));
  }, [ranchId, token]);

  useEffect(() => {
    if (!selected) return;
    void loadMessages(selected).catch((error) => setNotice(getFormError(error)));
    const timer = setInterval(() => void loadMessages(selected), 5000);
    return () => clearInterval(timer);
  }, [selected?.id, ranchId, token]);

  const send = async () => {
    const message = draft.trim();
    if (!token || !ranchId || !selected || !message || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await ranchChatApi.send(token, ranchId, selected.id, message);
      setDraft('');
      await Promise.all([loadMessages(selected), loadContacts()]);
    } catch (error) {
      setNotice(getFormError(error));
    } finally {
      setBusy(false);
    }
  };

  const clear = () => {
    if (!token || !ranchId || !selected || !messages.length) return;
    Alert.alert('Vaciar conversación', 'Los mensajes se eliminarán para ambos usuarios.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Vaciar',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await ranchChatApi.clear(token, ranchId, selected.id);
            setMessages([]);
            await loadContacts();
          } catch (error) {
            setNotice(getFormError(error));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  if (!ranchId)
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Selecciona un rancho para usar el chat.</Text>
      </View>
    );

  return (
    <View style={[styles.page, { paddingBottom: spacing.s3 + bottomInset + keyboard }]}>
      {notice && <Notice kind="error" message={notice} />}
      <ScrollView
        horizontal
        style={styles.contactsScroll}
        contentContainerStyle={styles.contacts}
        showsHorizontalScrollIndicator={false}
      >
        {contacts.map((contact) => (
          <Pressable
            key={contact.id}
            style={[styles.contact, selected?.id === contact.id && styles.contactActive]}
            onPress={() => setSelected(contact)}
          >
            {contact.profileImageData ? (
              <Image source={{ uri: contact.profileImageData }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarText}>{initials(contact)}</Text>
              </View>
            )}
            <Text numberOfLines={1} style={styles.contactName}>
              {contact.firstName} {contact.lastName}
            </Text>
            <Text numberOfLines={1} style={styles.contactRole}>
              {contact.role}
            </Text>
          </Pressable>
        ))}
        {!contacts.length && (
          <Text style={styles.muted}>No hay otros integrantes en este rancho.</Text>
        )}
      </ScrollView>

      {selected ? (
        <View style={styles.conversation}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>
                {selected.firstName} {selected.lastName}
              </Text>
              <Text style={styles.muted}>{selected.role}</Text>
            </View>
            <Pressable onPress={clear} disabled={!messages.length || busy} hitSlop={8}>
              <Trash2 size={20} color={messages.length ? colors.danger : colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.messages}>
            {messages.map((message) => {
              const own = message.senderUserId === user?.id;
              return (
                <View key={message.id} style={[styles.bubble, own ? styles.own : styles.peer]}>
                  <Text style={own ? styles.ownText : styles.peerText}>{message.message}</Text>
                </View>
              );
            })}
            {!messages.length && (
              <View style={styles.center}>
                <MessageCircle color={colors.muted} />
                <Text style={styles.muted}>Inicia la conversación con texto.</Text>
              </View>
            )}
          </ScrollView>
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Escribe un mensaje"
              placeholderTextColor={colors.muted}
              maxLength={2000}
              multiline
              style={styles.input}
            />
            <Button
              label="Enviar"
              icon={Send}
              onPress={send}
              loading={busy}
              disabled={!draft.trim()}
              size="sm"
            />
          </View>
        </View>
      ) : (
        <View style={styles.center}>
          <MessageCircle color={colors.muted} />
          <Text style={styles.muted}>Selecciona un integrante.</Text>
        </View>
      )}
    </View>
  );
}

const makeStyles = ({ colors, bottomInset }: AppTheme) =>
  StyleSheet.create({
    page: {
      flex: 1,
      padding: spacing.s3,
      paddingBottom: spacing.s3 + bottomInset,
      gap: spacing.s3,
      backgroundColor: colors.background,
    },
    // Sin esto la lista horizontal se estira a lo alto y deja tarjetas gigantes.
    contactsScroll: { flexGrow: 0, flexShrink: 0 },
    contacts: { gap: spacing.s2, paddingBottom: spacing.s1 },
    contact: {
      width: 132,
      padding: spacing.s2,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    contactActive: { borderColor: colors.green600, backgroundColor: colors.green50 },
    avatar: { width: 42, height: 42, borderRadius: 21 },
    avatarFallback: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.green100,
    },
    avatarText: { color: colors.green800, fontWeight: '700' },
    contactName: { marginTop: spacing.s1, color: colors.text, fontWeight: '700' },
    contactRole: { color: colors.muted, fontSize: 12 },
    conversation: {
      flex: 1,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.s3,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    title: { color: colors.text, fontWeight: '700', fontSize: 16 },
    messages: { flexGrow: 1, padding: spacing.s3, gap: spacing.s2 },
    bubble: {
      maxWidth: '82%',
      paddingHorizontal: spacing.s3,
      paddingVertical: spacing.s2,
      borderRadius: radius.md,
    },
    own: { alignSelf: 'flex-end', backgroundColor: colors.primary },
    peer: { alignSelf: 'flex-start', backgroundColor: colors.surfaceMuted },
    ownText: { color: colors.onPrimary },
    peerText: { color: colors.text },
    composer: {
      flexDirection: 'row',
      gap: spacing.s2,
      padding: spacing.s2,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      alignItems: 'flex-end',
    },
    input: {
      flex: 1,
      minHeight: 42,
      maxHeight: 100,
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.s3,
      paddingVertical: spacing.s2,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.s2,
      padding: spacing.s4,
    },
    muted: { color: colors.muted, textAlign: 'center' },
  });
