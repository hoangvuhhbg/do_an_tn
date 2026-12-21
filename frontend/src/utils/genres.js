/**
 * Thể loại lưu trong DB theo tên gốc MovieLens ("Sci-Fi", "Children's"…).
 * Giá trị gửi lên API (lọc theo thể loại) vẫn là tên gốc; GENRE_LABELS là tên hiện trên giao diện.
 */
export const GENRE_LABELS = {
  Action: 'Action',
  Adventure: 'Adventure',
  Animation: 'Animation',
  "Children's": "Children's",
  Comedy: 'Comedy',
  Crime: 'Crime',
  Documentary: 'Documentary',
  Drama: 'Drama',
  Fantasy: 'Fantasy',
  'Film-Noir': 'Film Noir',
  Horror: 'Horror',
  Musical: 'Musical',
  Mystery: 'Mystery',
  Romance: 'Romance',
  'Sci-Fi': 'Sci-Fi',
  Thriller: 'Thriller',
  War: 'War',
  Western: 'Western',
};

export const genreLabel = (g) => GENRE_LABELS[g] || g;

/** "Action, Sci-Fi" thành ["Action", "Sci-Fi"] (bỏ giá trị rỗng / "nan"). */
export function splitGenres(genre) {
  if (!genre) return [];
  return genre.split(',').map((g) => g.trim()).filter((g) => g && g.toLowerCase() !== 'nan');
}

/** Chip lọc trên trang chủ (thể loại chính). */
export const HOME_GENRES = ['Action', 'Adventure', 'Comedy', 'Drama', 'Sci-Fi', 'Horror', 'Romance', 'Thriller', 'Animation', "Children's"];

/** Các hàng theo thể loại trên trang chủ. */
export const HOME_GENRE_ROWS = ['Action', 'Comedy', 'Sci-Fi', 'Romance'];

/** Ảnh lớn hơn cho banner: TMDb đổi w780 sang w1280. */
export const largeImage = (url) => (url ? url.replace('/t/p/w780/', '/t/p/w1280/') : url);
