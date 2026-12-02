import ScrollRow from '../ScrollRow.jsx';
import { genreLabel } from '../../utils/genres';

/** Thanh chip thể loại (Tất cả + thể loại chính), dính dưới thanh trên khi cuộn. */
export default function GenreChips({ genres, value, onChange }) {
  const chip = (g, label) => {
    const active = value === g;
    return (
      <button key={g || 'all'} onClick={() => onChange(g)}
        // Viền focus vẽ vào trong (ring-inset) thay cho outline cách 2px: tránh viền đôi và không bị khung cuộn cắt mép
        className={`h-9 px-4 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-200
          focus-visible:outline-none focus-visible:border-accent focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent
          ${active ? 'bg-brand text-[#18181b] border border-brand shadow-sm' : 'bg-surface text-fg border border-line hover:border-brand hover:bg-accent-soft'}`}>
        {label}
      </button>
    );
  };
  return (
    <div className="sticky top-14 z-20 -mx-8 px-8 py-3 bg-bg/90 backdrop-blur border-b border-line">
      <ScrollRow className="gap-2 px-0" deps={[genres.length]} testId="genre-chips">
        {chip('', 'Tất cả')}
        {genres.map((g) => chip(g, genreLabel(g)))}
      </ScrollRow>
    </div>
  );
}
