import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getVideo, publishVideo } from '../../api/videos';
import { errorMessage } from '../../api/client';
import { GENRE_LABELS, splitGenres } from '../../utils/genres';
import { addMyVideoId } from '../../utils/myVideosStorage.js';
import { formatDateTime } from '../../utils/format';
import Button from '../../components/Button.jsx';
import Input, { Textarea } from '../../components/Input.jsx';
import Badge from '../../components/Badge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Spinner from '../../components/Spinner.jsx';
import { IconAlert, IconArrowLeft, IconCheck, IconFilm, IconUpload } from '../../components/icons.jsx';

const ALL_GENRES = Object.keys(GENRE_LABELS);
const ALLOWED_THUMBNAIL_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * VideoEditor.jsx — Chỉnh sửa thông tin bản nháp (tiêu đề, mô tả, thể loại, thumbnail) và xuất bản video.
 * Gọi PUT /api/v1/videos/publish → chuyển DRAFT sang PROCESSING và đẩy vào hàng đợi transcode.
 */
export default function VideoEditor() {
    const { videoId } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const toast = useToast();

    const previewUrl = location.state?.previewUrl || null;

    const [video, setVideo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [selectedGenres, setSelectedGenres] = useState([]);
    const [thumbnailFile, setThumbnailFile] = useState(null);
    const [thumbnailPreview, setThumbnailPreview] = useState(null);
    const [formError, setFormError] = useState('');
    const [publishing, setPublishing] = useState(false);

    usePageTitle(video?.title ? `Xuất bản: ${video.title}` : 'Chỉnh sửa & Xuất bản video');

    useEffect(() => {
        let active = true;
        setLoading(true);
        setLoadError('');
        getVideo(videoId)
            .then((res) => {
                if (!active) return;
                const v = res.video;
                setVideo(v);
                setTitle(v.title || '');
                setDescription(v.description || '');
                setSelectedGenres(splitGenres(v.genre));
                addMyVideoId(user?.userId, v.id);
            })
            .catch((err) => {
                if (!active) return;
                setLoadError(errorMessage(err, { 404: 'Không tìm thấy video này.' }));
            })
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, [videoId, user?.userId]);

    useEffect(() => () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    useEffect(() => () => {
        if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    }, [thumbnailPreview]);

    function toggleGenre(genre) {
        setFormError('');
        setSelectedGenres((prev) => {
            const next = prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre];
            if (next.join(', ').length > 255) {
                setFormError('Danh sách thể loại vượt quá 255 ký tự.');
                return prev;
            }
            return next;
        });
    }

    function handleThumbnailChange(e) {
        const file = e.target.files?.[0];
        e.target.value = ''; // cho phép chọn lại cùng 1 file nếu muốn
        if (!file) return;

        if (!ALLOWED_THUMBNAIL_TYPES.includes(file.type)) {
            setFormError('Ảnh thumbnail chỉ hỗ trợ định dạng JPG, PNG hoặc WEBP.');
            return;
        }
        if (file.size > MAX_THUMBNAIL_BYTES) {
            setFormError('Dung lượng ảnh thumbnail tối đa là 5MB.');
            return;
        }

        setFormError('');
        if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
        setThumbnailFile(file);
        setThumbnailPreview(URL.createObjectURL(file));
    }

    function removeThumbnail() {
        if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
        setThumbnailFile(null);
        setThumbnailPreview(null);
    }

    async function onSubmit(e) {
        e.preventDefault();
        const trimmedTitle = title.trim();
        if (!trimmedTitle) {
            setFormError('Tiêu đề video không được để trống.');
            return;
        }
        const genreString = selectedGenres.join(', ');
        if (genreString.length > 255) {
            setFormError('Thể loại không được vượt quá 255 ký tự.');
            return;
        }

        setPublishing(true);
        setFormError('');
        try {
            await publishVideo(
                {
                    videoId,
                    title: trimmedTitle,
                    description: description.trim(),
                    genre: genreString,
                },
                thumbnailFile
            );
            toast.success('Đã xuất bản video! Hệ thống đang chuyển mã sang HLS.');
            navigate('/my-videos', { replace: true });
        } catch (err) {
            const msg = errorMessage(err, {
                400: 'Video không ở trạng thái bản nháp hoặc dữ liệu không hợp lệ.',
                403: 'Bạn không phải chủ sở hữu của video này.',
                404: 'Không tìm thấy video.',
            });
            setFormError(msg);
            toast.error(msg);
        } finally {
            setPublishing(false);
        }
    }

    if (loading) {
        return (
            <div className="page flex items-center justify-center py-24">
                <Spinner className="w-8 h-8 text-accent" />
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="page">
                <EmptyState
                    icon={IconAlert}
                    title="Không tải được thông tin video"
                    description={loadError}
                    action={<Button to="/my-videos" variant="secondary" icon={IconArrowLeft}>Về Video của tôi</Button>}
                />
            </div>
        );
    }

    const isOwner = !video?.uploader?.id || !user?.userId || video.uploader.id === user.userId;
    if (!isOwner) {
        return (
            <div className="page">
                <EmptyState
                    icon={IconAlert}
                    title="Không có quyền chỉnh sửa"
                    description="Chỉ người tải video lên mới có thể chỉnh sửa thông tin và xuất bản."
                    action={<Button to="/my-videos" variant="secondary" icon={IconArrowLeft}>Về Video của tôi</Button>}
                />
            </div>
        );
    }

    if (video.status !== 'DRAFT') {
        return (
            <div className="page">
                <EmptyState
                    icon={IconFilm}
                    title="Video này đã được gửi xuất bản"
                    description={`Trạng thái hiện tại của video là ${video.status}. Chỉ video ở trạng thái Bản nháp (DRAFT) mới có thể xuất bản.`}
                    action={(
                        <div className="flex gap-3">
                            <Button to="/my-videos" variant="secondary" icon={IconArrowLeft}>Về Video của tôi</Button>
                            {video.status === 'COMPLETED' && <Button to={`/watch?v=${video.id}`}>Xem video</Button>}
                        </div>
                    )}
                />
            </div>
        );
    }

    const displayThumbnail = thumbnailPreview || video.thumbnailUrl || null;

    return (
        <div className="page">
            <Link to="/my-videos" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
                <IconArrowLeft className="w-4 h-4" /> Quay lại Video của tôi
            </Link>

            <div className="flex items-end justify-between gap-6 pb-6 mb-8 border-b border-line">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="page-title">Chi tiết & Xuất bản video</h1>
                        <Badge tone="neutral">Bản nháp</Badge>
                    </div>
                    <p className="page-subtitle">
                        Hoàn thiện tiêu đề, mô tả, ảnh bìa và thể loại trước khi đưa video vào hàng đợi chuyển mã phát trực tuyến.
                    </p>
                </div>
            </div>

            <form onSubmit={onSubmit} className="grid grid-cols-12 gap-8 items-start">
                <div className="col-span-7 card p-6 space-y-6">
                    <Input
                        label="Tiêu đề video *"
                        maxLength={255}
                        value={title}
                        onChange={(e) => { setTitle(e.target.value); setFormError(''); }}
                        placeholder="Nhập tiêu đề thu hút cho video của bạn"
                        hint={`${title.length}/255 ký tự`}
                    />

                    <Textarea
                        label="Mô tả"
                        rows={5}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Giới thiệu nội dung chính, bối cảnh hoặc thông tin thêm về video..."
                    />

                    {/* --- Chọn & Xem trước Thumbnail --- */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <label className="block text-[13px] font-medium text-muted">
                                Ảnh bìa (Thumbnail)
                            </label>
                            {thumbnailFile && (
                                <button
                                    type="button"
                                    onClick={removeThumbnail}
                                    className="text-xs text-danger-fg hover:underline"
                                >
                                    Xóa ảnh đã chọn
                                </button>
                            )}
                        </div>

                        <div className="flex items-start gap-4">
                            <div className="relative w-52 aspect-video shrink-0 rounded-xl overflow-hidden border border-line bg-surface-2 flex items-center justify-center">
                                {displayThumbnail ? (
                                    <img
                                        src={displayThumbnail}
                                        alt="Xem trước ảnh bìa"
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="text-center px-3 text-xs text-subtle">
                                        Chưa có ảnh bìa
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-surface-2 border border-line text-fg hover:border-brand cursor-pointer transition-colors">
                                    <IconUpload className="w-4 h-4" />
                                    {displayThumbnail ? 'Đổi ảnh bìa' : 'Tải ảnh bìa lên'}
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleThumbnailChange}
                                        className="hidden"
                                    />
                                </label>
                                <p className="text-xs text-subtle leading-relaxed">
                                    Hỗ trợ JPG, PNG hoặc WEBP (tối đa 5MB). Khuyến nghị tỷ lệ 16:9 (1280×720).
                                </p>
                                {thumbnailFile && (
                                    <p className="text-xs text-muted truncate max-w-xs" title={thumbnailFile.name}>
                                        Đã chọn: <span className="text-fg font-medium">{thumbnailFile.name}</span>
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <label className="block text-[13px] font-medium text-muted">
                                Thể loại {selectedGenres.length > 0 && <span className="text-accent">({selectedGenres.length} đã chọn)</span>}
                            </label>
                            {selectedGenres.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedGenres([])}
                                    className="text-xs text-muted hover:text-fg"
                                >
                                    Bỏ chọn tất cả
                                </button>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {ALL_GENRES.map((genre) => {
                                const selected = selectedGenres.includes(genre);
                                return (
                                    <button
                                        key={genre}
                                        type="button"
                                        onClick={() => toggleGenre(genre)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors
                      ${selected
                                            ? 'bg-accent text-white border-accent'
                                            : 'bg-surface-2 text-muted border-line hover:text-fg hover:border-brand'}`}
                                    >
                                        {selected && <IconCheck className="w-3.5 h-3.5" />}
                                        {GENRE_LABELS[genre]}
                                    </button>
                                );
                            })}
                        </div>
                        <p className="text-xs text-subtle">
                            Chọn một hoặc nhiều thể loại để hệ thống phân loại và gợi ý video chính xác hơn.
                        </p>
                    </div>

                    {formError && (
                        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger-fg">
                            {formError}
                        </p>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
                        <Button to="/my-videos" variant="secondary" disabled={publishing}>Để sau (giữ bản nháp)</Button>
                        <Button type="submit" icon={IconUpload} loading={publishing} disabled={!title.trim()}>
                            Xuất bản video
                        </Button>
                    </div>
                </div>

                <div className="col-span-5 space-y-5">
                    <div className="card overflow-hidden">
                        {previewUrl ? (
                            <video
                                src={previewUrl}
                                poster={displayThumbnail || undefined}
                                controls
                                className="w-full aspect-video bg-black"
                            />
                        ) : displayThumbnail ? (
                            <img
                                src={displayThumbnail}
                                alt="Ảnh bìa video"
                                className="w-full aspect-video object-cover bg-black"
                            />
                        ) : (
                            <div className="aspect-video bg-surface-2 flex flex-col items-center justify-center p-6 text-center">
                                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent mb-3">
                                    <IconFilm className="w-6 h-6" />
                                </div>
                                <p className="text-sm font-semibold text-fg">Tệp video thô đã sẵn sàng trên máy chủ</p>
                                <p className="mt-1 text-xs text-muted">
                                    Trình phát trực tuyến sẽ khả dụng sau khi bạn bấm Xuất bản và quá trình chuyển mã HLS hoàn tất.
                                </p>
                            </div>
                        )}
                        <div className="p-4 space-y-2 text-xs">
                            <div className="flex justify-between gap-2">
                                <span className="text-muted">Mã video</span>
                                <code className="font-mono text-fg">{video.id}</code>
                            </div>
                            <div className="flex justify-between gap-2">
                                <span className="text-muted">Tên tệp gốc</span>
                                <span className="truncate text-fg font-medium" title={video.title}>{video.title}</span>
                            </div>
                            {video.createdAt && (
                                <div className="flex justify-between gap-2">
                                    <span className="text-muted">Tải lên lúc</span>
                                    <span className="text-fg">{formatDateTime(video.createdAt)}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="card p-4 text-xs text-muted space-y-1.5 leading-relaxed">
                        <p className="font-semibold text-fg">Sau khi bấm “Xuất bản video”:</p>
                        <p>1. Trạng thái chuyển từ <b className="text-fg">Bản nháp</b> sang <b className="text-fg">Đang xử lý</b>.</p>
                        <p>2. Worker tự động chuyển mã MP4 sang luồng HLS (.m3u8) và tính thời lượng.</p>
                        <p>3. Hoàn tất, trạng thái chuyển thành <b className="text-fg">Đã xuất bản</b> và video sẵn sàng phát.</p>
                    </div>
                </div>
            </form>
        </div>
    );
}