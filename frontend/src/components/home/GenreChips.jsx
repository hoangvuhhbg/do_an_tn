import ScrollRow from '../ScrollRow.jsx';
import { genreLabel } from '../../utils/genres';

/** Thanh chip thể loại (Tất cả + thể loại chính), dính dưới thanh trên khi cuộn. */
export default function GenreChips({ genres, value, onChange }) {
  const chip = (g, label) => {
    const active = value === g;
    return (
      <button key={g || 'all'} onClick={() => onChange(g)}
        className={`h-9 px-4 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-200
          ${active ? 'bg-fg text-bg shadow' : 'bg-surface-2 text-fg/90 hover:bg-surface-3'}`}>
        {label}
      </button>
    );
  };
  return (
    <div className="sticky top-14 z-20 -mx-8 px-8 py-3 bg-bg/90 backdrop-blur border-b border-line/40">
      <ScrollRow className="gap-2 px-0" deps={[genres.length]} testId="genre-chips">
        {chip('', 'Tất cả')}
        {genres.map((g) => chip(g, genreLabel(g)))}
      </ScrollRow>
    </div>
  );
}
