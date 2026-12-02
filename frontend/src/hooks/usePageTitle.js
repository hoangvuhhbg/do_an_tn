import { useEffect } from 'react';

/** Đặt tiêu đề tab trình duyệt theo trang: "<title> · VideoHub". */
export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · VideoHub` : 'VideoHub — Nền tảng chia sẻ video';
  }, [title]);
}
