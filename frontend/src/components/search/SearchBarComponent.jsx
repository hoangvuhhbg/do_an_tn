import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getSearchSuggestions } from '../../api/search';
import { getHidden, getHistory, matchHistory, normalizeKeyword, removeHistory, saveHistory } from '../../utils/searchHistory';
import { IconClock, IconSearch, IconX } from '../icons.jsx';

/**
 * Thanh tìm kiếm (SearchBarComponent trong thiết kế): inSearch → ô nhập, btnSearch → nút kính lúp,
 * txtHistory → danh sách từ khóa đã tìm (lưu ở trình duyệt) + gợi ý từ khóa từ Redis. Gửi → /search?q=…
 */
export default function SearchBarComponent() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    const userId = user?.userId;
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [history, setHistory] = useState([]);
    const [suggestions, setSuggestions] = useState([]);
    const boxRef = useRef(null);
    const inputRef = useRef(null);

    // Ô tìm kiếm theo URL: ở trang kết quả hiện từ khóa đang tìm (kể cả khi bấm Back), trang khác để trống.
    useEffect(() => {
        setQuery(pathname === '/search' ? new URLSearchParams(search).get('q') || '' : '');
        setOpen(false);
    }, [pathname, search]);

    useEffect(() => setHistory(getHistory(userId)), [userId]);

    useEffect(() => {
        const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, []);

    // Gọi API gợi ý từ khóa có debounce 250ms
    useEffect(() => {
        if (!open) return undefined;
        let ignore = false;
        const timer = setTimeout(() => {
            getSearchSuggestions(query.trim(), 20)   // lấy dư để bù các mục bị ẩn
                .then((list) => !ignore && setSuggestions(list))
                .catch(() => !ignore && setSuggestions([]));
        }, 250);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [query, open]);

    function submit(text) {
        const q = text.trim().replace(/\s+/g, ' ');
        if (!q) {
            inputRef.current?.focus();
            return;
        }
        setQuery(q);
        setHistory(saveHistory(userId, q));
        setOpen(false);
        inputRef.current?.blur();
        navigate(`/search?q=${encodeURIComponent(q)}`);
    }

    const matched = matchHistory(history, query);
    const historySet = new Set(matched.map(normalizeKeyword));
    const hidden = getHidden(userId);
    const filteredSuggestions = suggestions
        .filter((item) => !historySet.has(normalizeKeyword(item)) && !hidden.has(normalizeKeyword(item)))
        .slice(0, 8);
    const hasDropdown = matched.length > 0 || filteredSuggestions.length > 0;

    return (
        <form role="search" onSubmit={(e) => { e.preventDefault(); submit(query); }} className="flex-1 flex justify-center">
            <div ref={boxRef} className="relative flex w-full max-w-[600px]"
                 onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
                <input ref={inputRef} value={query} maxLength={200} autoComplete="off"
                       onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
                       onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
                       placeholder="Tìm theo tiêu đề hoặc từ khóa tiếng Anh" aria-label="Từ khóa tìm kiếm"
                       className="flex-1 min-w-0 h-10 px-4 bg-surface border border-line rounded-l-full text-sm placeholder:text-subtle focus:outline-none focus:border-accent/70" />
                <button type="submit" className="h-10 px-5 bg-surface-2 border border-l-0 border-line rounded-r-full text-muted hover:text-fg" aria-label="Tìm kiếm">
                    <IconSearch />
                </button>

                {open && hasDropdown && (
                    <ul aria-label="Lịch sử và gợi ý tìm kiếm" className="absolute top-full inset-x-0 mt-1.5 card shadow-pop py-2 animate-slide-up">
                        {matched.map((item) => (
                            <li key={`h-${item}`} className="flex items-center hover:bg-surface-2">
                                <button type="button" onClick={() => submit(item)}
                                        className="flex-1 min-w-0 flex items-center gap-3 px-4 py-2 text-sm text-left">
                                    <IconClock className="w-4 h-4 shrink-0 text-subtle" />
                                    <span className="truncate">{item}</span>
                                </button>
                                <button type="button" onClick={() => setHistory(removeHistory(userId, item))}
                                        className="p-2 mr-2 rounded-full text-subtle hover:text-fg" aria-label={`Xóa “${item}” khỏi lịch sử tìm kiếm`}>
                                    <IconX className="w-4 h-4" />
                                </button>
                            </li>
                        ))}

                        {filteredSuggestions.map((item) => (
                            <li key={`s-${item}`} className="flex items-center hover:bg-surface-2">
                                <button type="button" onClick={() => submit(item)}
                                        className="flex-1 min-w-0 flex items-center gap-3 px-4 py-2 text-sm text-left">
                                    <IconSearch className="w-4 h-4 shrink-0 text-subtle" />
                                    <span className="truncate">{item}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </form>
    );
}