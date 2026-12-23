import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errorMessage } from '../../api/client';
import { addComment, deleteComment, getComments } from '../../api/comments';
import Avatar from '../Avatar.jsx';
import Button from '../Button.jsx';
import { timeAgo } from '../../utils/format';

export default function CommentSection({ videoId, requireLogin }) {
    const { isAuthenticated, user } = useAuth();
    const toast = useToast();

    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [content, setContent] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const [replyTo, setReplyTo] = useState(null); // { id, label }
    const [replyText, setReplyText] = useState('');
    const [deletingId, setDeletingId] = useState(null);

    const loadComments = useCallback(async () => {
        if (!videoId) return;
        setLoading(true);
        try {
            const list = await getComments(videoId);
            setComments(Array.isArray(list) ? list : []);
        } catch (e) {
            toast.error(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }, [videoId, toast]);

    useEffect(() => {
        loadComments();
    }, [loadComments]);

    // Nhóm comment con theo parentId để render dạng cây
    const childrenMap = useMemo(() => {
        const map = new Map();
        for (const c of comments) {
            const key = c.parentId ?? 'root';
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(c);
        }
        return map;
    }, [comments]);

    async function handleSubmit(e) {
        e.preventDefault();
        if (!requireLogin('comment on videos')) return;
        const text = content.trim();
        if (!text) return;

        setSubmitting(true);
        try {
            await addComment({ videoId, content: text, parentId: null });
            setContent('');
            await loadComments();
            toast.success('Comment posted.');
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    }

    async function handleReply(e, parentId) {
        e.preventDefault();
        if (!requireLogin('reply to comments')) return;
        const text = replyText.trim();
        if (!text) return;

        setSubmitting(true);
        try {
            await addComment({ videoId, content: text, parentId });
            setReplyText('');
            setReplyTo(null);
            await loadComments();
            toast.success('Reply posted.');
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDelete(commentId) {
        if (!window.confirm('Delete this comment and its replies?')) return;
        setDeletingId(commentId);
        try {
            await deleteComment(commentId);
            await loadComments();
            toast.success('Comment deleted.');
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setDeletingId(null);
        }
    }

    const canDelete = (c) =>
        isAuthenticated && String(user?.userId) === String(c.userId);   // server chỉ cho người viết xóa

    const renderBranch = (parentKey = 'root', depth = 0) => {
        const list = childrenMap.get(parentKey) || [];
        return list.map((c) => {
            const label = c.authorName || c.username || `User #${c.userId}`;
            return (
                <div key={c.id} className={depth > 0 ? 'ml-10 mt-3 pl-3 border-l border-line' : 'mt-4'}>
                    <div className="flex gap-3 items-start">
                        <Avatar name={label} size={depth > 0 ? 32 : 38} />
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-xs">
                                <span className="font-semibold text-fg text-sm">{label}</span>
                                {c.createdAt && (
                                    <span className="text-muted">{timeAgo(c.createdAt)}</span>
                                )}
                            </div>
                            <p className="mt-1 text-sm text-fg/90 whitespace-pre-line break-words">
                                {c.content}
                            </p>
                            <div className="mt-1.5 flex items-center gap-4 text-xs font-semibold text-muted">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!requireLogin('reply to comments')) return;
                                        setReplyTo({ id: c.id, label });
                                        setReplyText('');
                                    }}
                                    className="hover:text-fg"
                                >
                                    Reply
                                </button>
                                {canDelete(c) && (
                                    <button
                                        type="button"
                                        disabled={deletingId === c.id}
                                        onClick={() => handleDelete(c.id)}
                                        className="hover:text-red-500 disabled:opacity-50"
                                    >
                                        {deletingId === c.id ? 'Deleting…' : 'Delete'}
                                    </button>
                                )}
                            </div>

                            {replyTo?.id === c.id && (
                                <form onSubmit={(e) => handleReply(e, c.id)} className="mt-3 flex gap-2">
                                    <input
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        placeholder={`Reply to ${label}…`}
                                        autoFocus
                                        className="flex-1 h-9 px-3 rounded-lg bg-surface-2 border border-line text-sm focus:outline-none focus:border-accent"
                                    />
                                    <Button type="button" variant="secondary" onClick={() => setReplyTo(null)}>
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={submitting || !replyText.trim()}>
                                        Reply
                                    </Button>
                                </form>
                            )}
                        </div>
                    </div>
                    {renderBranch(c.id, depth + 1)}
                </div>
            );
        });
    };

    return (
        <section className="mt-6 rounded-xl bg-surface border border-line p-5">
            <h2 className="text-base font-bold">{comments.length} Comments</h2>

            <form onSubmit={handleSubmit} className="mt-4 flex gap-3 items-start">
                <Avatar name={user?.displayName || user?.username || 'Guest'} size={38} />
                <div className="flex-1 space-y-2">
                    <textarea
                        rows={2}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        onFocus={() => !isAuthenticated && requireLogin('comment on videos')}
                        placeholder={isAuthenticated ? 'Add a comment…' : 'Sign in to add a comment…'}
                        className="w-full p-3 rounded-xl bg-surface-2 border border-line text-sm resize-none focus:outline-none focus:border-accent"
                    />
                    <div className="flex justify-end">
                        <Button type="submit" disabled={submitting || !content.trim()}>
                            {submitting ? 'Posting…' : 'Comment'}
                        </Button>
                    </div>
                </div>
            </form>

            <div className="mt-4">
                {loading ? (
                    <p className="text-sm text-muted">Loading comments…</p>
                ) : comments.length === 0 ? (
                    <p className="text-sm text-muted">No comments yet. Be the first to comment!</p>
                ) : (
                    renderBranch('root', 0)
                )}
            </div>
        </section>
    );
}