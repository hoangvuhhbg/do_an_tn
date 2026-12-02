import { Link, Outlet } from 'react-router-dom';
import { Logo } from '../components/icons.jsx';
import PosterWall from '../components/PosterWall.jsx';

/** Bố cục trang đăng nhập / đăng ký: nửa trái là lưới ảnh phim chuyển động chậm + giới thiệu, nửa phải là thẻ form. */
export default function AuthLayout() {
  return (
    <div className="min-h-screen grid grid-cols-[1.1fr_1fr] bg-surface">
      <section className="relative overflow-hidden flex flex-col justify-between p-12 border-r border-line bg-gradient-to-br from-iris-100 to-iris-300">
        <PosterWall />
        <div className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-brand/40 blur-[120px]" />
        <div className="absolute bottom-[-180px] right-[-120px] w-[480px] h-[480px] rounded-full bg-brand/30 blur-[120px]" />
        <Link to="/" className="relative"><Logo /></Link>
        <div className="relative max-w-lg">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Xem, lưu và khám phá video <span className="text-accent">dành riêng cho bạn.</span>
          </h1>
          <p className="mt-4 text-muted leading-relaxed">
            Hệ gợi ý học từ lịch sử xem và lượt thích của bạn để đề xuất những video có nội dung tương tự.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-fg/85">
            {['Gợi ý video cá nhân hóa theo nội dung', 'Danh sách phát để lưu video yêu thích', 'Cộng đồng an toàn với cơ chế báo cáo vi phạm'].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-accent" />{t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-subtle">© 2026 VideoHub · Đồ án tốt nghiệp ngành Công nghệ thông tin</p>
      </section>
      <section className="flex items-center justify-center p-12">
        <div className="w-full max-w-sm">
          <Outlet />
        </div>
      </section>
    </div>
  );
}
