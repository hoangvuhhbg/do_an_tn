/**
 * Thể loại lưu trong DB theo tên gốc MovieLens ("Sci-Fi", "Children's"…); giao diện hiện tiếng Việt.
 * Giá trị gửi lên API (lọc theo thể loại) vẫn là tên gốc.
 */
export const GENRE_LABELS = {
  Action: 'Hành động',
  Adventure: 'Phiêu lưu',
  Animation: 'Hoạt hình',
  "Children's": 'Thiếu nhi',
  Comedy: 'Hài',
  Crime: 'Hình sự',
  Documentary: 'Tài liệu',
  Drama: 'Chính kịch',
  Fantasy: 'Giả tưởng',
  'Film-Noir': 'Phim đen',
  Horror: 'Kinh dị',
  Musical: 'Ca nhạc',
  Mystery: 'Bí ẩn',
  Romance: 'Tình cảm',
  'Sci-Fi': 'Khoa học viễn tưởng',
  Thriller: 'Giật gân',
  War: 'Chiến tranh',
  Western: 'Viễn Tây',
};

export const genreLabel = (g) => GENRE_LABELS[g] || g;

/** "Action, Sci-Fi" → ["Action", "Sci-Fi"] (bỏ giá trị rỗng / "nan"). */
export function splitGenres(genre) {
  if (!genre) return [];
  return genre.split(',').map((g) => g.trim()).filter((g) => g && g.toLowerCase() !== 'nan');
}
