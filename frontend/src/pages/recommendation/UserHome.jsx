import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getRecommendations } from '../../api/recommendations';
import { errorMessage } from '../../api/client';
import VideoGrid from '../../components/VideoGrid.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Button from '../../components/Button.jsx';
import { IconFire, IconLogin, IconSparkles, IconAlert } from '../../components/icons.jsx';

/**
 * UserHome.jsx — trang chủ hiển thị danh sách video gợi ý (thiết kế module gợi ý + playlist).
 * outSectionTitle → tiêu đề theo source; recommendedVideoList → VideoGrid; btnLogin → banner cho khách.
 * btnPlaylistManagement / btnLogout (thiết kế playlist) → nằm ở thanh bên và menu avatar.
 */
export default function UserHome() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError('');
    getRecommendations(24)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => { alive = false; };
  }, [user?.userId, reload]);

  const personal = data?.source === 'personal';
  const Icon = personal ? IconSparkles : IconFire;

  return (
    <div className="page">
      {!user && (
        <div className="mb-8 flex items-center justify-between gap-6 rounded-2xl border border-line bg-gradient-to-r from-accent/20 via-surface to-surface px-7 py-5">
          <div>
            <p className="font-semibold">Nhận gợi ý video dành riêng cho bạn</p>
            <p className="text-sm text-muted mt-0.5">Đăng nhập để hệ thống học từ lịch sử xem và lượt thích của bạn.</p>
          </div>
          <Button to="/login" icon={IconLogin}>Đăng nhập</Button>
        </div>
      )}

      <div className="flex items-end justify-between mb-6">
        <div>
          <h1 className="page-title flex items-center gap-2.5">
            {data && <Icon className="w-6 h-6 text-accent" />}
            {data ? (personal ? 'Đề xuất cho bạn' : 'Video phổ biến') : 'Đang tải…'}
          </h1>
          {data && (
            <p className="page-subtitle">
              {personal
                ? 'Dựa trên nội dung những video bạn đã xem và đã thích.'
                : 'Những video được xem và thích nhiều nhất trong 30 ngày qua.'}
            </p>
          )}
        </div>
      </div>

      {error ? (
        <EmptyState icon={IconAlert} title="Không tải được danh sách video" description={error}
          action={<Button variant="secondary" onClick={() => setReload((r) => r + 1)}>Thử lại</Button>} />
      ) : data && data.videos.length === 0 ? (
        <EmptyState title="Chưa có video nào" description="Hệ thống chưa có video nào sẵn sàng để xem." />
      ) : (
        <VideoGrid videos={data?.videos} loading={!data} />
      )}
    </div>
  );
}
