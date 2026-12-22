import { supabase } from './supabase';
import { localDateString } from './tasks';

// One chat message as the Coach screen uses it.
export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  quickReplies?: string[]; // chips under Star's message (not stored in the DB yet)
};

type MessageRow = { id: string; role: 'user' | 'assistant'; content: string; created_at: string };
const toMessage = (r: MessageRow): ChatMessage => ({
  id: r.id,
  role: r.role,
  content: r.content,
  createdAt: r.created_at,
});

// Chat history, oldest first. RLS limits it to the signed-in user.
export async function fetchMessages(limit = 100): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('id, role, content, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as MessageRow[]).map(toMessage).reverse();
}

// Save one message and return it with its real id/timestamp.
export async function saveMessage(role: 'user' | 'assistant', content: string): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('messages')
    .insert({ role, content })
    .select('id, role, content, created_at')
    .single();
  if (error) throw error;
  return toMessage(data as MessageRow);
}

// Get Star's reply to the user's latest message (which must already be saved).
// Calls the `coach` Edge Function, which reads recent history and asks Claude,
// then saves the reply here so it shows up in history next time.
export async function getCoachReply(_userMessage: string): Promise<ChatMessage> {
  const { data, error } = await supabase.functions.invoke<{ reply?: string; error?: string }>('coach', {
    // Local date + timezone so Star schedules tasks on the user's real days.
    body: { today: localDateString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
  });
  if (error) throw error;
  if (!data?.reply) throw new Error(data?.error ?? 'Empty reply from coach');
  return saveMessage('assistant', data.reply);
}

// Chips shown when the chat is empty, to get the conversation started.
export const STARTER_CHIPS = ['I want to start running', 'Help me read more', 'Plan a big goal'];
