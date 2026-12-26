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
      // text-xs panelde 13px'e çıkar (bkz. globals.css); diğer sayfalarda 12px kalır.
      fontSize: {
        xs: ['var(--text-xs-size, 0.75rem)', 'var(--text-xs-leading, 1rem)'],
      },
      // İkincil metin: koyu kart zeminlerinde en az 4.5:1 kontrast.
      textColor: { zinc: { 500: '#8e8e98', 600: '#85858f' } },
      placeholderColor: { zinc: { 500: '#8e8e98', 600: '#85858f' } },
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
