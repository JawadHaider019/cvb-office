import App from '../../App';
import { getSiteData } from '../../lib/siteData';

export const dynamic = 'force-dynamic';

// The admin area must never appear in search engines
export const metadata = {
    title: 'CVB-Office Admin',
    robots: { index: false, follow: false },
};

export default async function AdminPage() {
    const initialData = await getSiteData();
    return <App initialData={initialData} />;
}
