/** Hệ thống thiết kế VideoHub: nền sáng, một màu chủ đạo Aqua Splash (#85CED1). */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#f6fbfb',          // nền trang (pha aqua rất nhạt)
        surface: '#ffffff',     // thẻ, thanh trên, thanh bên
        'surface-2': '#f1f1f4', // ô nhập, hover
        'surface-3': '#e7e7ec',
        line: '#e4e4e9',        // đường viền
        fg: '#18181b',          // chữ chính
        muted: '#5b5b66',       // chữ phụ
        subtle: '#6b6b76',
        // Aqua Splash (Pantone 14-4812 TCX = #85CED1). 400 chỉ dùng cho điểm nhấn KHÔNG chứa chữ trên nền sáng (1.79:1 với trắng).
        aqua: {
          50: '#f2fafa', 100: '#e8f6f7', 200: '#d0eef0', 300: '#b4e2e4', 400: '#85CED1',
          500: '#5fb8bc', 600: '#3a9ba0', 700: '#1F7A80', 800: '#17696f',
        },
        brand: '#85CED1',       // điểm nhấn: viền, chip đang chọn, thanh tiến độ, chữ trên lớp phủ tối
        accent: { DEFAULT: '#1F7A80', hover: '#17696f', soft: '#e8f6f7' }, // nút chính, link, chữ nhấn (AA với chữ trắng)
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
        glow: '0 0 0 3px rgba(133,206,209,0.45)',
        lift: '0 14px 32px -8px rgba(31,122,128,0.35)',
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
