/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#1a425f', 50: '#eef3f7', 100: '#d8e3ec', 200: '#b3c7d8', 700: '#153650', 800: '#102b40', 900: '#0b1f2f' },
        sky: { DEFAULT: '#429ccd', 50: '#eff7fc', 100: '#d9ecf8', 200: '#b3d9f0', 600: '#2f86b8', 700: '#2a7aa8', 800: '#1f6089' },
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'] },
      keyframes: {
        slideIn: { from: { transform: 'translateX(100%)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
        fadeIn: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { slideIn: 'slideIn .25s ease-out forwards', fadeIn: 'fadeIn .2s ease-out forwards' },
    },
  },
  plugins: [],
};
