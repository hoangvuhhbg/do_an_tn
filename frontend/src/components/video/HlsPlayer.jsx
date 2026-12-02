import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Hls from 'hls.js';
import { IconAlert } from '../icons.jsx';

/**
 * Trình phát HLS (videoPlayer trong thiết kế). Dùng hls.js; Safari phát HLS sẵn nên dùng thẳng thẻ <video>.
 * ref trả về thẻ <video> để trang cha đọc currentTime (ghi tiến độ xem).
 */
const HlsPlayer = forwardRef(function HlsPlayer({ src, poster, autoPlay = true, className = '', ...events }, ref) {
  const videoRef = useRef(null);
  const [error, setError] = useState(null);
  useImperativeHandle(ref, () => videoRef.current);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return undefined;
    setError(null);
    let hls;
    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
        else setError('Không tải được video. Kiểm tra MinIO đang chạy và bucket hls-videos cho phép đọc công khai.');
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
    } else {
      setError('Trình duyệt không hỗ trợ phát HLS.');
    }
    if (autoPlay) video.play().catch(() => {}); // trình duyệt có thể chặn tự phát
    return () => {
      hls?.destroy();
    };
  }, [src, autoPlay]);

  return (
    <div className={`relative bg-black overflow-hidden ${className}`}>
      <video ref={videoRef} poster={poster} controls playsInline className="w-full h-full" {...events} />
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
