export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 900: '#07142F', 800: '#0A1F44', 700: '#12306B', 600: '#1B4399' },
        gold: { 300: '#F1D67E', 400: '#E3C25A', 500: '#D4AF37', 600: '#B8922A' },
      },
      fontFamily: { display: ['"Playfair Display"', 'serif'], body: ['Poppins', 'sans-serif'] },
      keyframes: {
        slideDown: { '0%': { transform: 'translateY(-100%)', opacity: 0 }, '100%': { transform: 'translateY(0)', opacity: 1 } },
        fadeUp: { '0%': { transform: 'translateY(30px)', opacity: 0 }, '100%': { transform: 'translateY(0)', opacity: 1 } },
        shine: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        zoom: { '0%': { transform: 'scale(1)' }, '100%': { transform: 'scale(1.12)' } },
        marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
      },
      animation: { slideDown: 'slideDown .9s ease-out both', fadeUp: 'fadeUp 1s ease-out both', shine: 'shine 4s linear infinite', zoom: 'zoom 18s ease-in-out infinite alternate', marquee: 'marquee 35s linear infinite' },
    },
  },
  plugins: [],
}
