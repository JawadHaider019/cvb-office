/**
 * Removes unconfirmed marketing claims from content that is already saved
 * (texts saved in the admin panel override the defaults in the code).
 *
 * Usage:  npm run content:remove-claims            (shows what would change)
 *         npm run content:remove-claims -- --apply (saves the changes)
 *
 * Changes go through the normal save path, so the previous state is kept in the
 * version history and can be restored in the admin panel.
 */
import dotenv from 'dotenv';
import { initDb, prisma } from '../config/db.js';
import { fetchFullSiteData, applySiteUpdate, validateSitePatch } from '../services/content.service.js';
dotenv.config();

// Whole strings (list entries, titles, badges)
const EXACT = new Map([
    ['SMARLPS GO! // 100 % DSGVO IN DEUTSCHLAND', 'TECHNOLOGIEPARTNER: SMARLPS'],
    ['Serverstandort Deutschland', 'Ein Angebot des CVB'],
    ['Hosting in Frankfurt am Main · Höchste Ausfallsicherheit', 'Caravan-Vermieter-Bund · über 1.000 betreute Fahrzeuge'],
    ['100 % DSGVO-konform', 'Technologiepartner Smarlps'],
    ['Keine Datenweitergabe · Verschlüsselte Übertragung', 'Die Software hinter CVB-Office'],
    ['Rechtssichere BGB-Muster', 'Digitale Verträge'],
    ['100 % DSGVO-KONFORM', 'EIN ANGEBOT DES CVB'],
    ['HOSTING IN DEUTSCHLAND', 'ÜBER 1.000 BETREUTE FAHRZEUGE'],
    ['0 % PROVISION', 'TECHNOLOGIEPARTNER SMARLPS'],
    ['Frankfurt am Main', ''],
]);

// Parts of longer texts
const PARTS = [
    ['Geprüfte Mietverträge papierlos direkt digital unterschreiben & rechtssicher archivieren.', 'Mietverträge papierlos und direkt digital unterschreiben, als PDF abgelegt.'],
    ['Live-Verfügbarkeiten & provisionsfreie Direktanfragen auf Deiner eigenen Domain.', 'Live-Verfügbarkeiten und Direktanfragen auf Deiner eigenen Website.'],
    ['Anfragen, Buchungen, rechtssichere Verträge und', 'Anfragen, Buchungen, digitale Verträge und'],
    ['Rechtssichere Mietverträge, Protokolle und Rechnungen sekundenschnell als PDF.', 'Mietverträge, Bestätigungen und Protokolle als PDF.'],
    ['über den rechtssicheren Mietvertrag', 'über den digitalen Mietvertrag'],
    ['volle Kostenkontrolle und digitale Rechtssicherheit', 'volle Kostenkontrolle und klare digitale Abläufe'],
    ['ohne Einrichtungsgebühr, ohne Buchungsprovisionen und 14 Tage unverbindlich testbar', 'und 14 Tage kostenlos testbar'],
    ['14 Tage kostenlos testen, keine automatische Verlängerung', '14 Tage kostenlos testen'],
    [' Es gibt keine automatische Verlängerung.', ''],
    ['die rechtssichere Digitalisierung Deiner Vermietung', 'die Digitalisierung Deiner Vermietung'],
    [' 100 % DSGVO-konform, faire Konditionen und 0 % Buchungsprovision.', ''],
    ['rechtssichere BGB-Musterverträge, digitale Vorab-Einweisung', 'digitale Verträge, digitale Vorab-Einweisung'],
    ['Rechtssichere Mietverträge werden direkt digital unterschrieben – papierlos und zeitsparend.', 'Mietverträge werden direkt digital unterschrieben – papierlos.'],
    [' Bis zu 50 % Zeitersparnis bei der Übergabe vor Ort.', ''],
];

// Anything still matching this afterwards is reported for a manual look
const LEFTOVER = /DSGVO-konform|DSGVO IN|Zeitersparnis|Provision|rechtssicher|BGB-Muster|Serverstandort|Frankfurt|ISO-zert|deutschen Server|Rechenzentren|Kreditkarte|kündbar|keine automatische Verlängerung|Made in Germany|juristisch geprüft/i;

const changes = [];
const leftovers = [];

function clean(value, where) {
    if (typeof value === 'string') {
        let next = EXACT.has(value) ? EXACT.get(value) : value;
        for (const [a, b] of PARTS) next = next.split(a).join(b);
        if (next !== value) changes.push({ where, from: value, to: next });
        if (LEFTOVER.test(next)) leftovers.push({ where, text: next });
        return next;
    }
    if (Array.isArray(value)) return value.map((v, i) => clean(v, `${where}[${i}]`));
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v, `${where}.${k}`)]));
    }
    return value;
}

const apply = process.argv.includes('--apply');
await initDb();
const data = await fetchFullSiteData();
const patch = {};
for (const key of ['content', 'features', 'steps', 'faqs']) {
    const before = data[key];
    if (before === undefined) continue;
    const after = clean(before, key);
    if (JSON.stringify(after) !== JSON.stringify(before)) patch[key] = after;
}
// Invented customer quotes: removed (the client can add real, approved ones)
if (Array.isArray(data.content?.testimonials) && data.content.testimonials.length > 0) {
    changes.push({ where: 'content.testimonials', from: `${data.content.testimonials.length} Einträge`, to: '[] (leer)' });
    patch.content = { ...(patch.content || data.content), testimonials: [] };
}

for (const c of changes) console.log(`- ${c.where}\n    vorher:  ${c.from}\n    nachher: ${c.to || '(leer)'}`);
for (const l of leftovers) console.log(`! Bitte manuell prüfen: ${l.where}: ${l.text}`);

if (Object.keys(patch).length === 0) {
    console.log('Keine gespeicherten Aussagen gefunden, die geändert werden müssen.');
}
else if (!apply) {
    console.log(`\n${changes.length} Änderung(en) gefunden. Zum Speichern: npm run content:remove-claims -- --apply`);
}
else {
    await applySiteUpdate(validateSitePatch(patch), 'system (Bereinigung)', 'remove unconfirmed claims');
    console.log(`\n✓ ${changes.length} Änderung(en) gespeichert. Der vorherige Stand liegt in der Versionshistorie.`);
}
await prisma.$disconnect().catch(() => { });
process.exit(0);
