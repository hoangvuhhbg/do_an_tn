import { Link } from 'react-router-dom';

/**
 * Tên / avatar kênh bấm được → trang kênh /channel/:id.
 * Không có channelId (video không có người đăng, hoặc người đăng là ADMIN) → chỉ hiện nội dung, không bấm được.
 * linkClassName: class chỉ dùng khi là link (hiệu ứng rê chuột, lớp nổi trên thẻ video).
 */
export default function ChannelLink({ channelId, className = '', linkClassName = '', children, ...props }) {
  if (channelId == null) return <span className={className}>{children}</span>;
  return (
    <Link to={`/channel/${channelId}`} className={`${className} ${linkClassName}`} {...props}>{children}</Link>
  );
}
