import { cache } from 'react';

/**
 * Loads the published page content on the server, so the first HTML a visitor
 * (or search engine) gets already contains the client's current texts and prices.
 * Server-side only (used by app/page.jsx and app/admin/page.jsx).
 */
const BACKEND_URL = (process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');

// cache(): metadata and page share one backend call per request
export const getSiteData = cache(async () => {
    try {
        const res = await fetch(`${BACKEND_URL}/api/content`, {
            cache: 'no-store',
            signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) return null;
        return await res.json();
    }
    catch {
        return null;
    }
});

export async function buildMetadata(path = '/') {
    const data = await getSiteData();
    const s = data?.generalSettings || {};
    const title = s.pageTitle || 'CVB-Office: Dein digitales Vermiet-Office | Caravan-Vermieter-Bund';
    const description = s.pageDescription || 'Anfrage, Buchung, Vertrag und Übergabe an einem Ort. Entwickelt für Wohnmobil- und Caravan-Vermieter im Caravan-Vermieter-Bund.';
    // Without an own share image, Next.js uses app/opengraph-image.jsx automatically
    const images = s.shareImage ? [{ url: s.shareImage, width: 1200, height: 630 }] : undefined;
    return {
        title,
        description,
        alternates: { canonical: path === '/' ? 'https://cvb-office.de/' : `https://cvb-office.de${path}` },
        openGraph: { type: 'website', url: 'https://cvb-office.de/', title, description, locale: 'de_DE', ...(images ? { images } : {}) },
        twitter: { card: 'summary_large_image', title, description, ...(images ? { images: images.map((i) => i.url) } : {}) },
        // Own favicon from the admin settings (otherwise the default from layout.jsx)
        ...(s.favicon ? { icons: { icon: s.favicon, apple: s.favicon } } : {}),
    };
}
