/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-nunito)', 'Nunito', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        blurple: {
          DEFAULT: '#5865F2',
          hover: '#4752C4',
          light: '#7983F5',
        },
        midnight: {
          950: '#060709',
          900: '#0C0E14',
          850: '#11141D',
          800: '#171A26',
          750: '#1c2030',
          700: '#232738',
        },
      },
    },
  },
  plugins: [],
};
