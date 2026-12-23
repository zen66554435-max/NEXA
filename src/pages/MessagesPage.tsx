import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Send, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';
import supabase from '../lib/supabase';
import Avatar from '../components/Avatar';

type Member = {
  user_id: string;
  role: string;
  profile: { username: string; display_name: string; avatar_url: string | null } | null;
};

type Conversation = {
  id: string;
  title: string;
  is_group: boolean;
  members: Member[];
  last_message: { body: string; created_at: string; sender_id: string } | null;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  sender: { username: string; display_name: string; avatar_url: string | null } | null;
};

export default function MessagesPage() {
  const { lang, dir } = useI18n();
  const { user } = useAuth();
  const ar = lang === 'ar';
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadedConversationId, setLoadedConversationId] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [recipient, setRecipient] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    const result = await api<{ conversations: Conversation[] }>('/messages');
    setConversations(result.conversations || []);
    return result.conversations || [];
  }, []);

  const loadMessages = useCallback(async () => {
    if (!activeId) return;
    const result = await api<{ messages: Message[] }>(`/messages?conversationId=${encodeURIComponent(activeId)}`);
    setMessages(result.messages || []);
    setLoadedConversationId(activeId);
  }, [activeId]);

  useEffect(() => {
    let alive = true;
    api<{ conversations: Conversation[] }>('/messages')
      .then((result) => {
        if (!alive) return;
        const items = result.conversations || [];
        setConversations(items);
        if (!activeId && items.length) setActiveId(items[0].id);
      })
      .catch(() => alive && setError(ar ? 'تعذر تحميل المحادثات.' : 'Could not load conversations.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [loadConversations, ar, activeId]);

  useEffect(() => {
    if (!activeId) return;
    api<{ messages: Message[] }>(`/messages?conversationId=${encodeURIComponent(activeId)}`)
      .then((result) => {
        setMessages(result.messages || []);
        setLoadedConversationId(activeId);
      })
      .catch(() => setError(ar ? 'تعذر تحميل الرسائل.' : 'Could not load messages.'));
    const channel = supabase
      .channel(`nexa-messages-${activeId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${activeId}`,
      }, () => {
        loadMessages().catch(() => undefined);
        loadConversations().catch(() => undefined);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [activeId, loadMessages, loadConversations, ar]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const createConversation = async () => {
    if (!recipient.trim()) return;
    setSending(true);
    setError('');
    try {
      const result = await api<{ conversationId: string }>('/messages', {
        method: 'POST',
        body: { action: 'create', recipientUsername: recipient.trim() },
      });
      await loadConversations();
      setActiveId(result.conversationId);
      setRecipient('');
      setShowNew(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (ar ? 'تعذر بدء المحادثة.' : 'Could not start conversation.'));
    } finally {
      setSending(false);
    }
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeId || !body.trim() || sending) return;
    const nextBody = body.trim();
    setBody('');
    setSending(true);
    setError('');
    try {
      await api('/messages', {
        method: 'POST',
        body: { action: 'send', conversationId: activeId, body: nextBody },
      });
      await Promise.all([loadMessages(), loadConversations()]);
    } catch (err: unknown) {
      setBody(nextBody);
      setError(err instanceof Error ? err.message : (ar ? 'تعذر إرسال الرسالة.' : 'Could not send message.'));
    } finally {
      setSending(false);
    }
  };

  const activeConversation = conversations.find((item) => item.id === activeId);
  const visibleMessages = loadedConversationId === activeId ? messages : [];
  const currentUserId = user?.id || '';

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-6xl flex-col px-3 pb-24 pt-4 lg:h-[calc(100dvh-24px)] lg:px-6 lg:pb-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{ar ? 'الرسائل' : 'Messages'}</h1>
          <p className="mt-1 text-xs text-zinc-500">{ar ? 'محادثاتك على NEXA' : 'Your conversations on NEXA'}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/notifications" className="btn btn-ghost text-xs">{ar ? 'الإشعارات' : 'Notifications'}</Link>
          <button type="button" onClick={() => setShowNew((value) => !value)} className="btn btn-primary text-xs">
            <MessageCircle className="size-4" /> {ar ? 'رسالة جديدة' : 'New message'}
          </button>
        </div>
      </div>

      {showNew && (
        <form onSubmit={(event) => { event.preventDefault(); void createConversation(); }} className="mb-4 flex gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <input value={recipient} onChange={(event) => setRecipient(event.target.value)} placeholder={ar ? 'اسم المستخدم' : 'Username'} className="field min-w-0 flex-1" dir="ltr" />
          <button type="submit" disabled={!recipient.trim() || sending} className="btn btn-primary">{ar ? 'ابدأ' : 'Start'}</button>
        </form>
      )}

      {error && <p role="alert" className="mb-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}

      <p role="note" className="mb-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs leading-relaxed text-amber-100/80">
        {ar ? 'تنبيه خصوصية: الرسائل الحالية غير مشفّرة من طرف إلى طرف. تجنّب إرسال كلمات المرور أو المعلومات شديدة الحساسية.' : 'Privacy note: messages are not end-to-end encrypted yet. Do not send passwords or highly sensitive information.'}
      </p>
      <div className="grid min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/10 bg-[#0b0a10] lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className={`min-h-0 border-b border-white/10 lg:border-b-0 lg:border-e ${activeId ? 'hidden lg:block' : 'block'}`}>
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-sm font-semibold">
            <Users className="size-4 text-zinc-400" /> {ar ? 'المحادثات' : 'Conversations'}
          </div>
          <div className="h-full overflow-y-auto">
            {loading ? (
              <p className="p-4 text-sm text-zinc-500">{ar ? 'جار التحميل…' : 'Loading…'}</p>
            ) : conversations.length ? conversations.map((conversation) => {
              const other = conversation.members.find((member) => member.user_id !== currentUserId);
              return (
                <button key={conversation.id} type="button" onClick={() => setActiveId(conversation.id)} className={`flex w-full items-center gap-3 border-b border-white/[0.05] px-4 py-3 text-start transition hover:bg-white/[0.04] ${activeId === conversation.id ? 'bg-white/[0.06]' : ''}`}>
                  <Avatar src={other?.profile?.avatar_url} name={conversation.title} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-white">{conversation.title}</span>
                    <span className="mt-1 block truncate text-xs text-zinc-500">{conversation.last_message?.body || (ar ? 'ابدأ المحادثة' : 'Start the conversation')}</span>
                  </span>
                </button>
              );
            }) : (
              <div className="p-6 text-center text-sm text-zinc-500">{ar ? 'لا توجد محادثات بعد. ابدأ محادثة جديدة.' : 'No conversations yet. Start a new one.'}</div>
            )}
          </div>
        </aside>

        <section className={`flex min-h-[55vh] min-w-0 flex-col ${activeId ? 'flex' : 'hidden lg:flex'}`}>
          {activeConversation ? (
            <>
              <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
                <button type="button" onClick={() => setActiveId(null)} className="rounded-lg p-1 text-zinc-400 lg:hidden" aria-label={ar ? 'رجوع' : 'Back'}><ArrowLeft className="size-5" /></button>
                <Avatar src={activeConversation.members.find((member) => member.user_id !== currentUserId)?.profile?.avatar_url} name={activeConversation.title} size={36} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{activeConversation.title}</p>
                  <p className="text-[11px] text-emerald-400">{ar ? 'محادثة خاصة' : 'Private conversation'}</p>
                </div>
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto p-4" dir={dir}>
                {visibleMessages.map((message) => (
                  <div key={message.id} className={`flex ${message.sender_id === currentUserId ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${message.sender_id === currentUserId ? 'bg-gradient-to-br from-brand-pink to-brand-violet text-white' : 'bg-white/[0.07] text-zinc-100'}`}>
                      <p className="whitespace-pre-wrap break-words">{message.body}</p>
                      <time className="mt-1 block text-[10px] opacity-60">{new Date(message.created_at).toLocaleTimeString(lang === 'ar' ? 'ar' : 'en', { hour: '2-digit', minute: '2-digit' })}</time>
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>
              <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-white/10 p-3">
                <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={1} maxLength={4000} placeholder={ar ? 'اكتب رسالة…' : 'Write a message…'} className="field max-h-28 min-h-11 flex-1 resize-y" dir={dir} />
                <button type="submit" disabled={!body.trim() || sending} aria-label={ar ? 'إرسال' : 'Send'} className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-pink to-brand-violet text-white disabled:opacity-40"><Send className="size-4" /></button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center text-zinc-500">
              <MessageCircle className="size-10" />
              <p className="text-sm">{ar ? 'اختر محادثة أو ابدأ واحدة جديدة.' : 'Choose a conversation or start a new one.'}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
