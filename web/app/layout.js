import { Inter, Space_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata = {
  title: 'Midnight Bot — Discord Yönetim Paneli & Web Player',
  description:
    '21 modül, 44 slash komutu, AI Sunucu Mimarı, canlı Web Player, ekonomi, sohbet oyunları ve PostgreSQL yedekleme ile Discord sunucu yönetimi.',
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="tr"
      className={`dark ${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-[#09090b] text-zinc-100 antialiased selection:bg-white selection:text-zinc-950 font-sans">
        {children}
      </body>
    </html>
  );
}
