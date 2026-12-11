/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Tajawal', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        gold: {
          400: '#fbbf24',
          500: '#b47b2b',
          600: '#92611e',
        },
        clubNavy: {
          light: '#0d172a',
          dark: '#070b14',
          cardDark: '#0e1726',
          borderDark: '#1e293b',
        },
      },
    },
  },
  plugins: [],
};
