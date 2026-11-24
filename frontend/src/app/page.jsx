import App from '../App';
import { getSiteData, buildMetadata } from '../lib/siteData';

// Always render with the latest saved content ("Save means live", brief 8.2)
export const dynamic = 'force-dynamic';

export async function generateMetadata() {
    return buildMetadata('/');
}

/** Organization + SoftwareApplication data for search engines (brief 9.5), using the current admin price. */
function buildJsonLd(data) {
    const price = Number(data?.priceSettings?.monthlyNet ?? 8.33).toFixed(2);
    const email = data?.generalSettings?.contactEmail || 'info@caravan-vermieter-bund.de';
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Organization',
                '@id': 'https://cvb-office.de/#organization',
                name: 'Caravan-Vermieter-Bund',
                url: data?.generalSettings?.cvbWebsiteLink || 'https://caravan-vermieter-bund.de',
                logo: 'https://cvb-office.de/images/cvb_office_logo.png',
                contactPoint: { '@type': 'ContactPoint', email, contactType: 'customer service', areaServed: 'DE' },
            },
            {
                '@type': 'SoftwareApplication',
                '@id': 'https://cvb-office.de/#software',
                name: 'CVB-Office',
                applicationCategory: 'BusinessApplication',
                operatingSystem: 'Web browser',
                offers: {
                    '@type': 'Offer',
                    price,
                    priceCurrency: 'EUR',
                    priceSpecification: { '@type': 'UnitPriceSpecification', price, priceCurrency: 'EUR', unitText: 'Fahrzeug / Monat netto' },
                },
                provider: { '@id': 'https://cvb-office.de/#organization' },
            },
        ],
    };
}

export default async function Page() {
    const initialData = await getSiteData();
    // "<" is escaped so saved text can never close the script tag
    const jsonLd = JSON.stringify(buildJsonLd(initialData)).replace(/</g, '\\u003c');
    return (<>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }}/>
      <App initialData={initialData}/>
    </>);
}
