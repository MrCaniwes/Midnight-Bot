import { Nunito, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const nunito = Nunito({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-nunito',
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
      className={`dark ${nunito.variable} ${jetbrainsMono.variable}`}
    >
      <body className={`${nunito.className} bg-[#09090b] text-zinc-100 antialiased selection:bg-white selection:text-zinc-950`}>
        {children}
      </body>
    </html>
  );
}
