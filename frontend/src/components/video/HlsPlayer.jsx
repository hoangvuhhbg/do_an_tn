import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Hls from 'hls.js';
import { IconAlert } from '../icons.jsx';

/**
 * Trình phát HLS (videoPlayer trong thiết kế). Safari phát HLS được sẵn, trình duyệt khác dùng hls.js.
 * ref trỏ tới thẻ <video> để trang cha đọc currentTime.
 */
const HlsPlayer = forwardRef(function HlsPlayer(
    { src, poster, autoPlay = true, startTime = 0, className = '', ...events },
    ref
) {
    const videoRef = useRef(null);
    const hlsRef = useRef(null);
    const readyRef = useRef(false);
    const appliedStartRef = useRef(false);
    const startTimeRef = useRef(startTime);
    startTimeRef.current = startTime;
    const [error, setError] = useState(null);
    const [levels, setLevels] = useState([]);
    const [currentLevel, setCurrentLevel] = useState(-1); // -1 = Tự động (ABR)
    const [activeLevel, setActiveLevel] = useState(-1); // Bậc chất lượng thực tế đang phát

    useImperativeHandle(ref, () => videoRef.current);

    const tryApplyStartTime = () => {
        const video = videoRef.current;
        const t = startTimeRef.current;
        if (!video || !readyRef.current || appliedStartRef.current || !t || t <= 0) return;
        if (video.readyState < 1) return;
        appliedStartRef.current = true;
        if (video.currentTime < 3) {
            video.currentTime = t;
        }
    };

    useEffect(() => {
        const video = videoRef.current;
        if (!video || !src) return undefined;

        readyRef.current = false;
        appliedStartRef.current = false;
        setError(null);
        setLevels([]);
        setCurrentLevel(-1);
        setActiveLevel(-1);

        const onLoadedMetadata = () => {
            readyRef.current = true;
            tryApplyStartTime();
        };
        video.addEventListener('loadedmetadata', onLoadedMetadata);
        video.addEventListener('canplay', onLoadedMetadata);

        let hls;
        if (Hls.isSupported()) {
            const initialStart = startTimeRef.current > 0 ? startTimeRef.current : -1;
            hls = new Hls({ enableWorker: true, startPosition: initialStart });
            hlsRef.current = hls;

            hls.loadSource(src);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
                setLevels(data.levels || []);
                if (hls.currentLevel >= 0) setActiveLevel(hls.currentLevel);
                readyRef.current = true;
                tryApplyStartTime();
                if (autoPlay) video.play().catch(() => {});
            });

            hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
                setActiveLevel(data.level);
            });

            hls.on(Hls.Events.ERROR, (_, data) => {
                if (!data.fatal) return;
                if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                    hls.recoverMediaError();
                } else {
                    setError('Could not load the video. Check that MinIO is running and the hls-videos bucket is publicly readable.');
                }
            });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = src;
            if (autoPlay) video.play().catch(() => {});
        } else {
            setError('Your browser does not support HLS playback.');
        }

        return () => {
            video.removeEventListener('loadedmetadata', onLoadedMetadata);
            video.removeEventListener('canplay', onLoadedMetadata);
            hls?.destroy();
            hlsRef.current = null;
        };
    }, [src, autoPlay]);

    // Trường hợp API lấy vị trí xem dở trả về sau khi manifest đã tải xong
    useEffect(() => {
        if (startTime > 0) tryApplyStartTime();
    }, [startTime]);

    const handleQualityChange = (e) => {
        const level = Number(e.target.value);
        setCurrentLevel(level);
        if (level >= 0) setActiveLevel(level);
        if (hlsRef.current) {
            hlsRef.current.currentLevel = level;
        }
    };

    const activeLvlObj = activeLevel >= 0 ? levels[activeLevel] : null;
    const activeLabel = activeLvlObj ? (activeLvlObj.height ? `${activeLvlObj.height}p` : `Level ${activeLevel + 1}`) : '';

    return (
        <div className={`relative bg-black overflow-hidden group ${className}`}>
            <video ref={videoRef} poster={poster} controls playsInline className="w-full h-full" {...events} />

            {levels.length > 1 && !error && (
                <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 rounded-lg bg-black/75 border border-white/15 px-2.5 py-1 text-xs text-white opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <label htmlFor="hls-quality" className="text-white/80">Quality:</label>
                    <select
                        id="hls-quality"
                        value={currentLevel}
                        onChange={handleQualityChange}
                        className="bg-transparent text-white font-semibold outline-none cursor-pointer"
                    >
                        <option value={-1} className="bg-neutral-900 text-white">
                            {currentLevel === -1 && activeLabel ? `Auto (${activeLabel})` : 'Auto'}
                        </option>
                        {levels.map((lvl, idx) => (
                            <option key={idx} value={idx} className="bg-neutral-900 text-white">
                                {lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {error && (
                <div className="absolute inset-0 grid place-items-center bg-black/80 p-8 text-center">
                    <div>
                        <IconAlert className="w-10 h-10 mx-auto text-warning" />
                        <p className="mt-3 text-sm text-muted max-w-md">{error}</p>
                    </div>
                </div>
            )}
        </div>
    );
});

export default HlsPlayer;