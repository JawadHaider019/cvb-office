import { DM_Sans, League_Spartan } from 'next/font/google';
import './globals.css';

// Fonts are downloaded at build time and served from cvb-office.de itself.
// Visitors never contact Google servers (brief 4.3 / 9.8).
const dmSans = DM_Sans({ subsets: ['latin'], style: ['normal', 'italic'], axes: ['opsz'], display: 'swap', variable: '--font-dm-sans' });
const leagueSpartan = League_Spartan({ subsets: ['latin'], display: 'swap', variable: '--font-league-spartan' });
export const viewport = {
    width: 'device-width',
    initialScale: 1,
};
export const metadata = {
    metadataBase: new URL('https://cvb-office.de'),
    title: 'CVB-Office: Dein digitales Vermiet-Office | Caravan-Vermieter-Bund',
    description: 'Anfrage, Buchung, Vertrag und Übergabe an einem Ort. Entwickelt für Wohnmobil- und Caravan-Vermieter im Caravan-Vermieter-Bund.',
    alternates: {
        canonical: 'https://cvb-office.de/',
    },
    icons: {
        icon: '/favicon.svg',
        apple: '/favicon.svg',
    },
    openGraph: {
        type: 'website',
        url: 'https://cvb-office.de/',
        title: 'CVB-Office: Dein digitales Vermiet-Office',
        description: 'Anfrage, Buchung, Vertrag und Übergabe an einem Ort. Ein Angebot des Caravan-Vermieter-Bund.',
        locale: 'de_DE',
    },
    twitter: {
        card: 'summary_large_image',
        title: 'CVB-Office: Dein digitales Vermiet-Office',
        description: 'Anfrage, Buchung, Vertrag und Übergabe an einem Ort. Ein Angebot des Caravan-Vermieter-Bund.',
    },
};
export default function RootLayout({ children, }) {
    return (<html lang="de-DE" className={`${dmSans.variable} ${leagueSpartan.variable}`}>
      <body className="bg-[#FFFFFF] text-[#384808] antialiased selection:bg-[#A09048] selection:text-white">
        {children}
      </body>
    </html>);
}
