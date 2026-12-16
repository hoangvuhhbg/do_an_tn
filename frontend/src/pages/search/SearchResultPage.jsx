import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { searchVideos } from '../../api/search';
import { errorMessage } from '../../api/client';
import VideoGrid from '../../components/VideoGrid.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Button from '../../components/Button.jsx';
import { IconAlert, IconSearch } from '../../components/icons.jsx';

/**
 * Trang kết quả tìm kiếm (SearchResultPage trong thiết kế): /search?q=… Video khớp tiêu đề đứng trước,
 * sau đó là video gần nghĩa với từ khóa (quyết định mục G).
 */
export default function SearchResultPage() {
  const [params] = useSearchParams();
  const q = (params.get('q') || '').trim();
  const [result, setResult] = useState(null);   // { source, videos }; null = đang tải
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  usePageTitle(q ? `${q} – Tìm kiếm` : 'Tìm kiếm');

  useEffect(() => {
    if (!q) return undefined;
    let ignore = false;   // đổi từ khóa khi phản hồi cũ chưa về → bỏ phản hồi cũ
    setResult(null);
    setError('');
    searchVideos(q)
      .then((r) => !ignore && setResult(r))
      .catch((e) => !ignore && setError(errorMessage(e)));
    return () => { ignore = true; };
  }, [q, attempt]);

  if (!q) {
    return (
      <div className="page">
        <EmptyState icon={IconSearch} title="Bạn muốn tìm video gì?"
          description="Nhập tiêu đề video hoặc từ khóa tiếng Anh vào ô tìm kiếm phía trên." />
      </div>
    );
  }

  const videos = result?.videos || [];
  return (
    <div className="page">
      <h1 className="page-title break-words">Kết quả cho “{q}”</h1>
      {result?.source === 'title' && videos.length > 0 && (
        <p className="text-xs text-subtle mt-1">Đang hiển thị kết quả khớp tiêu đề</p>
      )}
      <div className="mt-6">
        {error ? (
          <EmptyState icon={IconAlert} title="Không tìm kiếm được" description={error}
            action={<Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>Thử lại</Button>} />
        ) : result && videos.length === 0 ? (
          <EmptyState icon={IconSearch} title={`Không tìm thấy kết quả phù hợp cho từ khóa “${q}”`}
            description="Hãy thử từ khóa tiếng Anh khác hoặc gõ đúng tiêu đề video." />
        ) : (
          <VideoGrid videos={videos} loading={!result} />
        )}
      </div>
    </div>
  );
}
