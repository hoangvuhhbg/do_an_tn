import usePageTitle from '../../hooks/usePageTitle.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { TOKEN_KEY, errorMessage } from '../../api/client';
import { getLike, getProgress, getVideo, recordView, sendProgress, toggleLike } from '../../api/videos';
import { getRelated } from '../../api/recommendations';
import HlsPlayer from '../../components/video/HlsPlayer.jsx';
import SaveToPlaylistModal from '../../components/video/SaveToPlaylistModal.jsx';
import ReportModal from '../../components/video/ReportModal.jsx';
import SubscribeButton from '../../components/video/SubscribeButton.jsx';
import VideoCard from '../../components/VideoCard.jsx';
import Avatar from '../../components/Avatar.jsx';
import ChannelLink from '../../components/ChannelLink.jsx';
import Badge from '../../components/Badge.jsx';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton, { VideoCardSkeleton } from '../../components/Skeleton.jsx';
import {
    IconArrowLeft, IconBookmark, IconFlag, IconMessage, IconShare, IconThumbUp, IconVideo,
} from '../../components/icons.jsx';
import { formatCompact, formatDate, formatDuration, formatViews, timeAgo } from '../../utils/format';
import { genreLabel, splitGenres } from '../../utils/genres';
import { trackProgressSave, updateLocalVideoProgress } from '../../utils/watchProgress.js';
import CommentSection from '../../components/video/CommentSection.jsx';

const PROGRESS_INTERVAL_MS = 15000;

export default function WatchVideo() {
    const [params] = useSearchParams();
    const videoId = params.get('v');
    const { isAuthenticated, user } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const location = useLocation();

    const [data, setData] = useState(null); // { video, url }
    const [error, setError] = useState(null);
    usePageTitle(data?.video?.title || (error ? 'Video unavailable' : 'Loading…'));
    const [related, setRelated] = useState(null);
    const [like, setLike] = useState({ liked: false, likeCount: 0 });
    const [liking, setLiking] = useState(false);
    const [saveOpen, setSaveOpen] = useState(false);
    const [saved, setSaved] = useState(false);
    const [reportOpen, setReportOpen] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [resumeTime, setResumeTime] = useState(0);

    // tải dữ liệu
    useEffect(() => {
        if (!videoId) return undefined;
        let alive = true;
        setData(null); setError(null); setRelated(null); setExpanded(false); setSaved(false); setResumeTime(0);
        window.scrollTo({ top: 0 });
        getVideo(videoId)
            .then((d) => alive && setData(d))
            .catch((e) => alive && setError(e.response?.status === 404 || e.response?.status === 400
                ? 'notfound' : errorMessage(e)));
        getRelated(videoId, 12)
            .then((d) => alive && setRelated(d.videos))
            .catch(() => alive && setRelated([]));
        getLike(videoId)
            .then((d) => alive && setLike(d))
            .catch(() => {});
        if (isAuthenticated) {
            getProgress(videoId)
                .then((p) => {
                    if (alive && !p.completed && p.positionSeconds >= 5) {
                        setResumeTime(p.positionSeconds);
                    }
                })
                .catch(() => {});
        }
        return () => { alive = false; };
    }, [videoId, isAuthenticated]);

    // ghi tiến độ xem
    const playerRef = useRef(null);
    const watched = useRef({ seconds: 0, sent: 0, last: null, viewSent: false });

    const flush = useCallback((useKeepalive = false) => {
        const w = watched.current;
        const seconds = Math.round(w.seconds * 10) / 10;
        if (!videoId || seconds < 1) return;

        if (!w.viewSent) {
            w.viewSent = true;
            if (useKeepalive) {
                const token = localStorage.getItem(TOKEN_KEY);
                fetch(`/api/v1/videos/${videoId}/view`, {
                    method: 'POST',
                    keepalive: true,
                    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                }).catch(() => {});
            } else {
                recordView(videoId).catch(() => {});
            }
        }

        // chỉ gửi số giây xem thêm từ lần gửi trước, server cộng dồn
        const delta = Math.floor(w.seconds - w.sent);
        const rawPos = playerRef.current ? playerRef.current.currentTime : w.last;
        const positionSeconds = Math.floor(rawPos || 0);
        if (!isAuthenticated || (delta < 1 && !(useKeepalive && positionSeconds >= 5))) return;
        const sendDelta = Math.max(delta, 0);
        w.sent += sendDelta;
        if (useKeepalive) {
            trackProgressSave(
                fetch(`/api/v1/videos/${videoId}/progress`, {
                    method: 'POST',
                    keepalive: true,
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}` },
                    body: JSON.stringify({ watchedSeconds: sendDelta, positionSeconds }),
                }).catch(() => {})
            );
        } else {
            trackProgressSave(
                sendProgress(videoId, sendDelta, positionSeconds)
                    .then((res) => {
                        const dur = res?.durationSeconds;
                        if (dur > 0) {
                            updateLocalVideoProgress(user?.userId, videoId, (res.positionSeconds || 0) / dur);
                        }
                    })
                    .catch(() => { w.sent -= sendDelta; })   // lỗi thì lần sau gửi bù
            );
        }
    }, [isAuthenticated, user?.userId, videoId]);

    useEffect(() => {
        watched.current = { seconds: 0, sent: 0, last: null, viewSent: false };
        const timer = setInterval(() => flush(), PROGRESS_INTERVAL_MS);
        const onUnload = () => flush(true);
        window.addEventListener('beforeunload', onUnload);
        return () => {
            clearInterval(timer);
            window.removeEventListener('beforeunload', onUnload);
            flush();
        };
    }, [videoId, flush]);

    const onTimeUpdate = (e) => {
        const t = e.currentTarget.currentTime;
        const w = watched.current;
        if (w.last != null) {
            const delta = t - w.last;
            const limit = Math.max(2, 1.5 * (e.currentTarget.playbackRate || 1));
            if (delta > 0 && delta < limit) w.seconds += delta;
        }
        w.last = t;
    };
    const onSeeking = (e) => { watched.current.last = e.currentTarget.currentTime; };

    // thao tác
    const requireLogin = (what) => {
        if (isAuthenticated) return true;
        toast.info(`Sign in to ${what}.`, {
            action: { label: 'Sign in now', onClick: () => navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`) },
        });
        return false;
    };

    async function onLike() {
        if (!requireLogin('like videos')) return;
        setLiking(true);
        try {
            setLike(await toggleLike(videoId));
        } catch (e) {
            toast.error(errorMessage(e));
        } finally {
            setLiking(false);
        }
    }

    async function onShare() {
        const link = `${window.location.origin}/watch?v=${videoId}`;
        try {
            await navigator.clipboard.writeText(link);
            toast.success('Video link copied.');
        } catch {
            toast.info(link);
        }
    }

    const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/'));

    if (!videoId || error === 'notfound') {
        return (
            <EmptyState icon={IconVideo} className="min-h-[70vh]" title="This video does not exist or has been removed"
                        description="It may have been deleted or blocked for violating community guidelines, or the link is wrong."
                        action={<Button to="/">Back to home</Button>} />
        );
    }
    if (error) {
        return <EmptyState className="min-h-[70vh]" title="Could not load the video" description={error}
                           action={<Button variant="secondary" onClick={() => window.location.reload()}>Retry</Button>} />;
    }

    const video = data?.video;
    const channel = video?.uploader?.displayName || video?.uploader?.username || 'Unknown channel';
    // Tài khoản ADMIN không phải kênh (user-service trả 404) nên không gắn link
    const channelId = video?.uploader?.role === 'ADMIN' ? null : video?.uploader?.id;
    const genres = splitGenres(video?.genre);
    const playable = video?.status === 'COMPLETED';

    return (
        <div className="px-8 py-6 max-w-[1720px] mx-auto">
            <button onClick={goBack} className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-fg">
                <IconArrowLeft className="w-4 h-4" /> Back
            </button>

            <div className="grid grid-cols-[minmax(0,1fr)_400px] gap-8">
                {/* cột trái: trình phát và thông tin */}
                <div className="min-w-0">
                    {data ? (
                        playable ? (
                            <>
                                <HlsPlayer ref={playerRef} src={data.url} poster={video.thumbnailUrl}
                                           startTime={resumeTime}
                                           className="aspect-video rounded-2xl shadow-card"
                                           onTimeUpdate={onTimeUpdate} onSeeking={onSeeking} onPause={() => flush()} onEnded={() => flush()} />
                                {resumeTime >= 5 && (
                                    <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl bg-accent-soft px-3.5 py-2 text-xs">
                                        <span className="text-fg">
                                            Resume from where you left off at <b className="text-accent">{formatDuration(resumeTime)}</b>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (playerRef.current) playerRef.current.currentTime = 0;
                                                watched.current.last = 0;
                                                setResumeTime(0);
                                            }}
                                            className="font-semibold text-accent hover:underline"
                                        >
                                            Start over
                                        </button>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="aspect-video rounded-2xl bg-surface border border-line grid place-items-center text-center p-8">
                                <div>
                                    <IconVideo className="w-10 h-10 mx-auto text-muted" />
                                    <p className="mt-3 font-semibold">This video is being processed</p>
                                    <p className="text-sm text-muted mt-1">It will be ready once transcoding finishes. Please check back later.</p>
                                </div>
                            </div>
                        )
                    ) : (
                        <Skeleton className="aspect-video rounded-2xl" />
                    )}

                    {data ? (
                        <>
                            <h1 className="mt-5 text-[22px] font-bold leading-snug">{video.title}</h1>
                            <div className="mt-4 flex items-center justify-between gap-4 flex-wrap">
                                <div className="flex items-center gap-3 min-w-0">
                                    <ChannelLink channelId={channelId} className="flex items-center gap-3 min-w-0"
                                                 linkClassName="group/channel rounded-lg">
                                        <Avatar name={channel} size={44} />
                                        <span className="min-w-0">
                                            <span className="block font-semibold truncate group-hover/channel:text-accent">{channel}</span>
                                            <span className="block text-xs text-muted">Channel</span>
                                        </span>
                                    </ChannelLink>
                                    <div className="ml-3"><SubscribeButton channelId={video.uploader?.id} /></div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button onClick={onLike} disabled={liking}
                                            className={`inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold transition-colors disabled:opacity-60
                      ${like.liked ? 'bg-accent text-white hover:bg-accent-hover' : 'bg-surface-2 hover:bg-surface-3'}`}
                                            aria-pressed={like.liked}>
                                        <IconThumbUp filled={like.liked} className="w-5 h-5" />
                                        {like.liked ? 'Liked' : 'Like'}
                                        <span className={`pl-2 border-l ${like.liked ? 'border-white/30' : 'border-line'}`}>{formatCompact(like.likeCount)}</span>
                                    </button>
                                    <PillButton icon={IconBookmark} filled={saved}
                                                onClick={() => requireLogin('save videos to playlists') && setSaveOpen(true)}>Save</PillButton>
                                    <PillButton icon={IconShare} onClick={onShare}>Share</PillButton>
                                    <PillButton icon={IconFlag} onClick={() => requireLogin('report videos') && setReportOpen(true)}>Report</PillButton>
                                </div>
                            </div>

                            <div className="mt-5 rounded-xl bg-surface border border-line p-4">
                                <div className="flex items-center gap-2 flex-wrap text-sm font-semibold">
                                    <span>{formatViews(data.viewCount ?? video.viewCount ?? 0)}</span>
                                    <span className="text-muted">•</span>
                                    <span title={formatDate(video.createdAt)}>Uploaded {timeAgo(video.createdAt)}</span>
                                    {genres.map((g) => <Badge key={g}>{genreLabel(g)}</Badge>)}
                                </div>
                                {video.description ? (
                                    <>
                                        <p className={`mt-2 text-sm text-fg/85 leading-relaxed whitespace-pre-line ${expanded ? '' : 'line-clamp-3'}`}>
                                            {video.description}
                                        </p>
                                        {video.description.length > 240 && (
                                            <button onClick={() => setExpanded((x) => !x)} className="mt-1 text-sm font-semibold text-muted hover:text-fg">
                                                {expanded ? 'Show less' : 'Show more'}
                                            </button>
                                        )}
                                    </>
                                ) : (
                                    <p className="mt-2 text-sm text-subtle">No description.</p>
                                )}
                            </div>

                            <CommentSection videoId={videoId} requireLogin={requireLogin} />
                        </>
                    ) : (
                        <div className="mt-5 space-y-3">
                            <Skeleton className="h-7 w-2/3" />
                            <div className="flex items-center gap-3"><Skeleton className="w-11 h-11 rounded-full" /><Skeleton className="h-4 w-40" /></div>
                            <Skeleton className="h-24 w-full rounded-xl" />
                        </div>
                    )}
                </div>

                {/* cột phải: video liên quan */}
                <aside>
                    <h2 className="text-lg font-bold mb-4">Related videos</h2>
                    <div className="space-y-4">
                        {related === null
                            ? Array.from({ length: 8 }, (_, i) => <VideoCardSkeleton key={i} horizontal />)
                            : related.length === 0
                                ? <p className="text-sm text-muted">No related videos yet.</p>
                                : related.map((v) => <VideoCard key={v.id} video={v} horizontal />)}
                    </div>
                </aside>
            </div>

            <SaveToPlaylistModal open={saveOpen} onClose={() => setSaveOpen(false)} videoId={videoId} onChange={setSaved} />
            <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} videoId={videoId} videoTitle={video?.title} />
        </div>
    );
}

function PillButton({ icon: Icon, filled, onClick, children }) {
    return (
        <button onClick={onClick}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-surface-2 hover:bg-surface-3 text-sm font-semibold transition-colors">
            <Icon filled={filled} className="w-5 h-5" />{children}
        </button>
    );
}