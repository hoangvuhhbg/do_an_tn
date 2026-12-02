/** Hệ thống thiết kế VideoHub: nền tối kiểu YouTube/Netflix, một màu nhấn đỏ-hồng. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0f0f12',          // nền trang
        surface: '#18181d',     // thẻ, thanh bên
        'surface-2': '#222229', // ô nhập, hover
        'surface-3': '#2c2c35',
        line: '#2c2c35',        // đường viền
        fg: '#f1f1f4',          // chữ chính
        muted: '#a1a1ad',       // chữ phụ
        subtle: '#71717f',
        accent: { DEFAULT: '#e5304a', hover: '#ff4560', soft: 'rgba(229,48,74,0.14)' },
        success: '#22c55e',
        warning: '#f59e0b',
        danger: '#ef4444',
        info: '#3b82f6',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.4), 0 8px 24px rgba(0,0,0,0.25)',
        pop: '0 12px 40px rgba(0,0,0,0.55)',
        glow: '0 0 0 3px rgba(229,48,74,0.35)',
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
