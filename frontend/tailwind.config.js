/** Hệ thống thiết kế VideoHub: nền sáng, màu chủ đạo Indigo (#4F46E5), điểm nhấn phụ tím nhạt (#8B7CF6). */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F8F8FD',          // nền trang (pha indigo rất nhạt)
        surface: '#FFFFFF',     // thẻ, thanh trên, thanh bên
        'surface-2': '#F1F1F8', // ô nhập, hover
        'surface-3': '#E6E6F0',
        line: '#E5E5EF',        // đường viền
        fg: '#17172A',          // chữ chính
        muted: '#525266',       // chữ phụ
        subtle: '#646478',
        // Dải Indigo của VideoHub. 400 (brand) chỉ làm nền chip/nhãn (chữ #18181b) hoặc thanh tiến độ (3,33:1 với trắng), KHÔNG làm chữ trên nền sáng.
        iris: {
          50: '#F5F5FF', 100: '#EBEBFE', 200: '#D9D8FC', 300: '#C2BEFA', 400: '#8B7CF6',
          500: '#7366F1', 600: '#5F55EA', 700: '#4F46E5', 800: '#4338CA',
        },
        brand: '#8B7CF6',       // điểm nhấn phụ: chip đang chọn, thanh tiến độ, nhãn "Phù hợp xx%", chữ trên lớp phủ tối
        accent: { DEFAULT: '#4F46E5', hover: '#4338CA', soft: '#EEEFFE' }, // nút chính, link, chữ nhấn (AA với chữ trắng)
        // Màu trạng thái: hệ riêng, không theo accent. *-fg dùng cho chữ trên nền sáng.
        success: '#16a34a', 'success-fg': '#166534',
        warning: '#d97706', 'warning-fg': '#b45309',
        danger: '#dc2626', 'danger-fg': '#b91c1c',
        info: '#2563eb', 'info-fg': '#1d4ed8',
        'purple-fg': '#7e22ce',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,16,24,0.06), 0 4px 16px rgba(16,16,24,0.06)',
        pop: '0 12px 40px rgba(16,16,24,0.18)',
        glow: '0 0 0 3px rgba(139,124,246,0.45)',
        lift: '0 14px 32px -8px rgba(79,70,229,0.35)',
      },
      keyframes: {
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'slide-up': { from: { opacity: 0, transform: 'translateY(12px) scale(0.98)' }, to: { opacity: 1, transform: 'none' } },
        'slide-in-right': { from: { opacity: 0, transform: 'translateX(24px)' }, to: { opacity: 1, transform: 'none' } },
        'hero-zoom': { from: { transform: 'scale(1.12)' }, to: { transform: 'scale(1.03)' } },
        'page-in': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        'marquee-up': { from: { transform: 'translateY(0)' }, to: { transform: 'translateY(-50%)' } },
        'marquee-down': { from: { transform: 'translateY(-50%)' }, to: { transform: 'translateY(0)' } },
      },
      animation: {
        shimmer: 'shimmer 1.4s linear infinite',
        'fade-in': 'fade-in 0.15s ease-out',
        'slide-up': 'slide-up 0.2s ease-out',
        'slide-in-right': 'slide-in-right 0.25s ease-out',
        'hero-zoom': 'hero-zoom 12s ease-out forwards',
        'page-in': 'page-in 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        'marquee-up': 'marquee-up 70s linear infinite',
        'marquee-down': 'marquee-down 70s linear infinite',
      },
    },
  },
  plugins: [],
};
