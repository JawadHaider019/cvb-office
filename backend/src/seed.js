import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
const prisma = new PrismaClient();
export async function runSeed() {
    console.log('Seeding CVB-Office database...');
    // 1. Admin User
    // No default password: the first admin comes from ADMIN_EMAIL / ADMIN_PASSWORD (min. 12 characters).
    // An existing admin's password is never overwritten by seeding.
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPass = process.env.ADMIN_PASSWORD || '';
    if (adminEmail && adminPass.length >= 12) {
        const passwordHash = await bcrypt.hash(adminPass, 12);
        await prisma.adminUser.upsert({
            where: { email: adminEmail },
            update: {},
            create: { email: adminEmail, password_hash: passwordHash },
        });
        console.log(`✓ Admin user configured: ${adminEmail}`);
    }
    else {
        console.warn('! ADMIN_EMAIL / ADMIN_PASSWORD (min. 12 Zeichen) nicht gesetzt – kein Admin angelegt. Später: npm run admin:create -- <email> <passwort>');
    }
    // 2. Settings
    const settingsList = [
        { key: 'monthly_net_per_vehicle', value: '8.33' },
        { key: 'yearly_net_per_vehicle', value: '100.00' },
        { key: 'currency', value: '€' },
        { key: 'alert_email', value: process.env.ALERT_EMAIL || 'info@caravan-vermieter-bund.de' },
        { key: 'contact_email', value: 'info@caravan-vermieter-bund.de' },
        { key: 'sender_name', value: 'CVB-Office Vermieter-Office' },
        { key: 'trial_link', value: 'https://ausprobieren.smarlps.de' },
        { key: 'cvb_website_link', value: 'https://caravan-vermieter-bund.de' },
        { key: 'page_title', value: 'CVB-Office – Das offizielle Vermieter-Office für Wohnmobil- & Caravan-Vermieter' },
        { key: 'page_description', value: 'Digitale Vorab-Einweisung und zentrales Vermiet-Cockpit für unabhängige Vermieter.' },
        { key: 'price_note_text', value: 'Der Betrag wird zusätzlich zur jährlichen CVB-Mitgliedsgebühr berechnet.' },
    ];
    for (const s of settingsList) {
        await prisma.setting.upsert({
            where: { key: s.key },
            update: { value: s.value },
            create: s,
        });
    }
    console.log('✓ System & Pricing settings seeded');
    // Page texts, lists and FAQs are not seeded: until the client saves own content in the admin
    // panel, the page shows the reviewed defaults from frontend/src/data/defaultContent.js.
    // No demo sign-up requests are created (no fake personal data in the database).
    console.log('Seed completed successfully!');
}
if (process.argv[1] && (process.argv[1].endsWith('seed.js') || process.argv[1].endsWith('seed.ts') || process.argv[1].includes('seed'))) {
    runSeed()
        .catch((e) => {
        console.error('Seed error:', e);
        process.exit(1);
    })
        .finally(async () => {
        await prisma.$disconnect();
    });
}
