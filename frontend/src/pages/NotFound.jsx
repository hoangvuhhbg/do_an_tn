import usePageTitle from '../hooks/usePageTitle.js';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';

export default function NotFound() {
  usePageTitle('Không tìm thấy trang');
  return (
    <EmptyState className="min-h-[70vh]" title="Không tìm thấy trang"
      description="Đường dẫn bạn truy cập không tồn tại hoặc đã bị thay đổi."
      action={<Button to="/">Về trang chủ</Button>} />
  );
}
