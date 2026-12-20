import { Link } from 'react-router-dom';

/**
 * Tên hoặc avatar kênh, bấm vào mở /channel/:id. Không có channelId thì chỉ hiển thị.
 * linkClassName chỉ áp dụng khi bấm được.
 */
export default function ChannelLink({ channelId, className = '', linkClassName = '', children, ...props }) {
  if (channelId == null) return <span className={className}>{children}</span>;
  return (
    <Link to={`/channel/${channelId}`} className={`${className} ${linkClassName}`} {...props}>{children}</Link>
  );
}
