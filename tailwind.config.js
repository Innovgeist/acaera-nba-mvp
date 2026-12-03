/** @type {import('tailwindcss').Config} */
// Palette and type taken from https://www.acaera.in/ (primary #2B5280, accent #5186C6, Inter).
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#2b5280', 50: '#f1f5fa', 100: '#dde7f3', 200: '#b5c9e0', 700: '#234469', 800: '#1a3a5f', 900: '#0f2847' },
        sky: { DEFAULT: '#5186c6', 50: '#f5f9ff', 100: '#e1edfb', 200: '#b5d7ff', 600: '#3d6ba3', 700: '#3d6ba3', 800: '#2b5280' },
        paper: '#f6f8fa',
        chalk: '#e4edf8',
        amberink: '#c47a12',
        brick: '#b23a2e',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
      },
      keyframes: {
        slideIn: { from: { transform: 'translateX(100%)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
        fadeIn: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { slideIn: 'slideIn .25s ease-out forwards', fadeIn: 'fadeIn .2s ease-out forwards' },
    },
  },
  plugins: [],
};
