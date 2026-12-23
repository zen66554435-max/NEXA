import { useCallback, useEffect, useRef, useState } from 'react';
import { X, Heart, Send, Trash2, Loader2, Flag } from 'lucide-react';
import type { CommentT, FeedVideo } from '../lib/types';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';
import { useTimeAgo } from '../lib/i18n';
import { formatCount } from '../lib/format';
import Avatar from './Avatar';
import Spinner from './Spinner';
import ReportModal from './ReportModal';
import SignInPrompt from './SignInPrompt';

type Props = {
  video: FeedVideo;
  onClose: () => void;
  onCountChange: (delta: number) => void;
};

export default function CommentSheet({ video, onClose, onCountChange }: Props) {
  const { t } = useI18n();
  const timeAgo = useTimeAgo();
  const { user, profile } = useAuth();
  const { push } = useToast();
  const [comments, setComments] = useState<CommentT[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<CommentT | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [reporting, setReporting] = useState<string | null>(null);
  const [authPrompt, setAuthPrompt] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  const fetchComments = useCallback(async () => {
    try {
      const data = await api<{ items: CommentT[] }>(`/comments?videoId=${video.id}&limit=30`);
      setComments(data.items);
    } catch {
      push(t('common.error'), 'error');
    } finally {
      setLoading(false);
    }
  }, [video.id, push, t]);

  useEffect(() => {
    let active = true;
    api<{ items: CommentT[] }>(`/comments?videoId=${video.id}&limit=30`)
      .then((data) => { if (active) setComments(data.items); })
      .catch(() => { if (active) push(t('common.error'), 'error'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [video.id, push, t]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (!user) {
      setAuthPrompt(true);
      return;
    }
    setBusy(true);
    try {
      const { comment } = await api<{ comment: CommentT }>('/comments', {
        method: 'POST',
        body: { videoId: video.id, body: text.trim(), parentId: replyTo?.id || null },
      });
      if (replyTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyTo.id
              ? { ...c, replies: [...c.replies, comment], reply_count: c.reply_count + 1 }
              : c,
          ),
        );
      } else {
        setComments((prev) => [{ ...comment, replies: [] }, ...prev]);
      }
      onCountChange(1);
      setText('');
      setReplyTo(null);
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleLike = async (comment: CommentT) => {
    if (!user) {
      setAuthPrompt(true);
      return;
    }
    const patch = (c: CommentT): CommentT => ({
      ...c,
      liked: !c.liked,
      likes_count: c.likes_count + (c.liked ? -1 : 1),
    });
    setComments((prev) =>
      prev.map((c) =>
        c.id === comment.id
          ? patch(c)
          : { ...c, replies: c.replies.map((r) => (r.id === comment.id ? patch(r) : r)) },
      ),
    );
    try {
      const res = await api<{ active: boolean; count: number }>('/comment-likes', {
        method: 'POST',
        body: { commentId: comment.id },
      });
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id
            ? { ...c, liked: res.active, likes_count: res.count }
            : {
                ...c,
                replies: c.replies.map((r) => (r.id === comment.id ? { ...r, liked: res.active, likes_count: res.count } : r)),
              },
        ),
      );
    } catch {
      fetchComments();
    }
  };

  const removeComment = async (comment: CommentT) => {
    if (!window.confirm(t('feed.deleteVideoConfirm'))) return;
    try {
      await api('/comments', { method: 'DELETE', body: { id: comment.id } });
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
      onCountChange(-1);
      push(t('feed.commentDeleted'), 'success');
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    }
  };

  const loadReplies = async (comment: CommentT) => {
    if (expanded[comment.id]) {
      setExpanded((prev) => ({ ...prev, [comment.id]: false }));
      return;
    }
    try {
      const data = await api<{ items: CommentT[] }>(`/comments?videoId=${video.id}&parentId=${comment.id}&limit=50`);
      setComments((prev) => prev.map((c) => (c.id === comment.id ? { ...c, replies: data.items } : c)));
      setExpanded((prev) => ({ ...prev, [comment.id]: true }));
    } catch {
      push(t('common.error'), 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 sm:items-center sm:justify-end sm:p-6">
      <div className="flex h-[78dvh] w-full flex-col rounded-b-none rounded-t-3xl bg-white text-zinc-900 shadow-2xl animate-pop sm:h-[min(720px,86dvh)] sm:max-w-[420px] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3.5">
          <h3 className="text-sm font-bold text-zinc-900">
            {t('feed.comments')}{' '}
            <span className="text-zinc-400">({formatCount(video.comments_count)})</span>
          </h3>
          <button type="button" onClick={onClose} className="text-zinc-500 hover:text-zinc-900">
            <X className="size-5" />
          </button>
        </div>

        <div ref={listRef} className="thin-scroll flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <Spinner className="py-10" />
          ) : comments.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-sm font-medium text-zinc-700">{t('feed.noComments')}</p>
              <p className="mt-1 text-xs text-zinc-400">{t('feed.noCommentsDesc')}</p>
            </div>
          ) : (
            <div className="space-y-5">
              {comments.map((c) => (
                <div key={c.id}>
                  <CommentRow
                    comment={c}
                    onLike={() => toggleLike(c)}
                    onReply={() => {
                      if (!user) {
                        setAuthPrompt(true);
                        return;
                      }
                      setReplyTo(c);
                    }}
                    onDelete={() => removeComment(c)}
                    onReport={() => setReporting(c.id)}
                    canDelete={user?.id === c.user?.id || ['moderator', 'admin'].includes(profile?.role || '')}
                    timeAgo={timeAgo}
                  />
                  {c.reply_count > 0 && (
                    <button
                      type="button"
                      onClick={() => loadReplies(c)}
                      className="mt-2 flex items-center gap-2 text-xs font-semibold text-zinc-500 hover:text-zinc-900"
                    >
                      <span className="h-px w-6 bg-zinc-300" />
                      {expanded[c.id]
                        ? t('feed.hideReplies')
                        : t('feed.viewReplies', { count: c.reply_count })}
                    </button>
                  )}
                  {c.replies.length > 0 && (
                    <div className="mt-3 space-y-4 border-s border-zinc-200 ps-3">
                      {c.replies.map((r) => (
                        <CommentRow
                          key={r.id}
                          comment={r}
                          onLike={() => toggleLike(r)}
                          onReply={() => {
                            if (!user) {
                              setAuthPrompt(true);
                              return;
                            }
                            setReplyTo(r.parent_id ? (comments.find((x) => x.id === r.parent_id) ?? r) : r);
                          }}
                          onDelete={() => removeComment(r)}
                          onReport={() => setReporting(r.id)}
                          canDelete={user?.id === r.user?.id || ['moderator', 'admin'].includes(profile?.role || '')}
                          timeAgo={timeAgo}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={submit} className="border-t border-zinc-200 bg-white p-3">
          {replyTo && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[11px] text-zinc-600">
              <span className="truncate">
                {t('feed.replyingTo')} @{replyTo.user?.username}
              </span>
              <button type="button" onClick={() => setReplyTo(null)} className="text-zinc-400 hover:text-zinc-900">
                <X className="size-3.5" />
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              className="field"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('feed.commentPlaceholder')}
              maxLength={500}
            />
            <button
              type="submit"
              disabled={busy || !text.trim()}
              className="btn btn-primary size-10 shrink-0 rounded-full p-0"
              aria-label={t('feed.postComment')}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            </button>
          </div>
        </form>
      </div>

      {reporting && (
        <ReportModal
          targetType="comment"
          targetId={reporting}
          onClose={() => setReporting(null)}
        />
      )}
      {authPrompt && <SignInPrompt onClose={() => setAuthPrompt(false)} />}
    </div>
  );
}

function CommentRow({
  comment,
  onLike,
  onReply,
  onDelete,
  onReport,
  canDelete,
  timeAgo,
}: {
  comment: CommentT;
  onLike: () => void;
  onReply: () => void;
  onDelete: () => void;
  onReport: () => void;
  canDelete: boolean;
  timeAgo: (iso: string) => string;
}) {
  const { t } = useI18n();
  return (
    <div className="flex gap-2.5">
      <Avatar src={comment.user?.avatar_url} name={comment.user?.display_name} size={32} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-zinc-900">@{comment.user?.username}</span>
          {comment.user?.is_verified && (
            <span aria-label="Verified" className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-full bg-sky-500 text-[9px] font-bold text-white">✓</span>
          )}
          <span className="text-[10px] text-zinc-400">{timeAgo(comment.created_at)}</span>
        </div>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-zinc-700">
          {comment.body}
        </p>
        <div className="mt-1.5 flex items-center gap-3 text-[11px] text-zinc-400">
          <button type="button" onClick={onReply} className="font-semibold hover:text-zinc-900">
            {t('feed.reply')}
          </button>
          {!canDelete && (
            <button type="button" onClick={onReport} className="hover:text-zinc-900">
              <Flag className="size-3" />
            </button>
          )}
          {canDelete && (
            <button type="button" onClick={onDelete} className="hover:text-rose-600">
              <Trash2 className="size-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onLike}
            className={`flex items-center gap-1 font-semibold ${comment.liked ? 'text-brand-pink' : 'text-zinc-400 hover:text-zinc-900'}`}
          >
            <Heart className={`size-3 ${comment.liked ? 'fill-current' : ''}`} />
            {formatCount(comment.likes_count)}
          </button>
        </div>
      </div>
    </div>
  );
}
