/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif'
        ],
        serif: ['"Noto Serif Georgian"', 'Georgia', '"Times New Roman"', 'serif'],
      },
      colors: {
        // Neutrals of the guest pages, warmed up to parchment (light) and walnut (dark).
        // The admin panel uses other scales and is not affected.
        paper: '#fbf4e4',
        gray: {
          50: '#faf2e0', 100: '#f1e5cc', 200: '#e0ceab', 300: '#c9b288', 400: '#94805d',
          500: '#74614a', 600: '#5b4a35', 700: '#483828', 800: '#322519', 900: '#21160d',
        },
        zinc: {
          50: '#faf3e3', 100: '#f3e8d2', 200: '#e2d2b3', 300: '#cdba98', 400: '#b8a482', 500: '#968160',
          600: '#5f4c35', 700: '#4a3826', 800: '#332519', 900: '#20150d', 950: '#150d07',
        },
      },
    },
  },
  plugins: [],
}
