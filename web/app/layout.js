import './globals.css';

export const metadata = {
  title: 'Midnight Bot | Web Player & Dashboard',
  description: 'Spotify tarzı canlı müzik kontrol paneli ve yönetim arayüzü',
};

export default function RootLayout({ children }) {
  return (
    <html lang="tr" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#080a0f] text-gray-100 antialiased selection:bg-blurple selection:text-white font-['Nunito',sans-serif]">
        {children}
      </body>
    </html>
  );
}
