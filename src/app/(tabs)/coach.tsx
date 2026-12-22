import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StarMascot } from '../../components/StarMascot';
import { fetchMessages, getCoachReply, saveMessage, STARTER_CHIPS, type ChatMessage } from '../../lib/coach';
import { useTheme } from '../../theme/ThemeProvider';

const HEADER_HEIGHT = 44; // default iOS tab header, used to offset the keyboard

// Coach tab: chat with Star. Messages are saved to `messages`; replies are a placeholder for now.
export default function CoachScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null); // null = loading
  const [input, setInput] = useState('');
  const inputRef = useRef<TextInputInstance>(null);
  // "+ New goal" on the Goals tab opens Coach with ?prefill=...
  const { prefill } = useLocalSearchParams<{ prefill?: string }>();
  const [thinking, setThinking] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const localId = useRef(0); // ids for messages that aren't saved yet

  // Load history when the tab opens.
  useFocusEffect(
    useCallback(() => {
      fetchMessages()
        .then(setMessages)
        .catch((e) => {
          console.warn('Loading chat failed:', e);
          setMessages((prev) => prev ?? []);
        });
    }, []),
  );

  // Apply a prefill once, focus the input, then clear the param so it doesn't re-apply.
  useFocusEffect(
    useCallback(() => {
      if (!prefill) return;
      setInput(prefill);
      router.setParams({ prefill: undefined });
      setTimeout(() => inputRef.current?.focus(), 300);
    }, [prefill]),
  );

  async function send(text: string) {
    const content = text.trim();
    if (!content || thinking) return;
    setInput('');
    setThinking(true);

    // Show my message straight away with a temporary id, then swap in the saved row.
    const tempId = `temp-${++localId.current}`;
    const mine: ChatMessage = { id: tempId, role: 'user', content, createdAt: new Date().toISOString() };
    setMessages((prev) => [...(prev ?? []), mine]);

    try {
      const saved = await saveMessage('user', content);
      setMessages((prev) => (prev ?? []).map((m) => (m.id === tempId ? saved : m)));
      const reply = await getCoachReply(content);
      setMessages((prev) => [...(prev ?? []), reply]);
    } catch (e) {
      console.warn('Sending failed:', e);
      setMessages((prev) => [
        ...(prev ?? []),
        {
          id: `err-${++localId.current}`,
          role: 'assistant',
          content: "Hmm, that didn't send. Check your connection and try again.",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setThinking(false);
    }
  }

  const list = messages ?? [];
  const last = list[list.length - 1];
  // Chips: under Star's latest message if it has any, or starter chips on an empty chat.
  const chips = list.length === 0 ? STARTER_CHIPS : last?.role === 'assistant' ? (last.quickReplies ?? []) : [];

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top + HEADER_HEIGHT}
    >
      {messages === null ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : (
        <FlatList
          ref={listRef}
          data={list}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={styles.empty}>
              <StarMascot level={2} size={110} />
              <Text style={[styles.emptyTitle, { color: colors.ink }]}>Hi, I&apos;m Star!</Text>
              <Text style={[styles.emptyBody, { color: colors.muted }]}>
                Tell me about a goal for this year and I&apos;ll help you make a plan.
              </Text>
            </View>
          }
          renderItem={({ item }) => <Bubble message={item} />}
          ListFooterComponent={
            <>
              {thinking && (
                <View style={[styles.bubble, styles.left, { backgroundColor: colors.card }]}>
                  <Text style={{ color: colors.muted }}>Star is thinking…</Text>
                </View>
              )}
              {!thinking && chips.length > 0 && (
                <View style={styles.chips}>
                  {chips.map((c) => (
                    <Pressable
                      key={c}
                      onPress={() => send(c)}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.chip,
                        { borderColor: colors.accent, backgroundColor: colors.card, opacity: pressed ? 0.7 : 1 },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: colors.accent }]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </>
          }
        />
      )}

      {/* Input bar */}
      <View style={[styles.inputBar, { backgroundColor: colors.bg }]}>
        <TextInput
          ref={inputRef}
          value={input}
          onChangeText={setInput}
          placeholder="Tell Star anything"
          placeholderTextColor={colors.muted}
          multiline
          style={[styles.input, { backgroundColor: colors.card, color: colors.ink, borderColor: colors.soft }]}
        />
        <Pressable
          onPress={() => send(input)}
          disabled={!input.trim() || thinking}
          accessibilityRole="button"
          accessibilityLabel="Send"
          style={[styles.send, { backgroundColor: colors.accent, opacity: !input.trim() || thinking ? 0.5 : 1 }]}
        >
          <Ionicons name="arrow-up" size={20} color={colors.card} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

// One chat bubble: Star on the left in a card-colored bubble, me on the right in accent.
function Bubble({ message }: { message: ChatMessage }) {
  const { colors } = useTheme();
  const mine = message.role === 'user';
  return (
    <View
      style={[
        styles.bubble,
        mine ? styles.right : styles.left,
        { backgroundColor: mine ? colors.accent : colors.card },
      ]}
    >
      <Text style={[styles.bubbleText, { color: mine ? colors.card : colors.ink }]}>{message.content}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { marginTop: 32 },
  list: { padding: 16, gap: 10, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 20, fontWeight: '700' },
  emptyBody: { fontSize: 15, textAlign: 'center' },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  left: { alignSelf: 'flex-start', borderBottomLeftRadius: 6 },
  right: { alignSelf: 'flex-end', borderBottomRightRadius: 6 },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: '600' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 15,
    maxHeight: 120,
  },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
