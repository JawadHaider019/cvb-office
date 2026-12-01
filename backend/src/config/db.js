import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
export const prisma = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});
export let isConnectedToPostgres = false;
const defaultDatabase = {
    requests: [],
    // Page texts and lists: empty here on purpose. The page then uses the reviewed defaults in
    // frontend/src/data/defaultContent.js until the client saves own content in the admin panel.
    content: {},
    priceSettings: {
        monthlyNet: 8.33,
        yearlyNet: 100.0,
        // {monatspreis} / {jahrespreis} are filled in with the current price by the page
        noteText: '{monatspreis} € netto pro Monat und Fahrzeug bei jährlicher Abrechnung ({jahrespreis} € netto/Jahr). Zzgl. MwSt. Exklusiv für CVB-Mitglieder.',
        currency: '€',
    },
    generalSettings: {
        alertEmail: 'info@caravan-vermieter-bund.de',
        senderName: 'CVB-Office Vermieter-Office',
        trialLink: 'https://ausprobieren.smarlps.de',
        cvbWebsiteLink: 'https://caravan-vermieter-bund.de',
        contactEmail: 'info@caravan-vermieter-bund.de',
        // Up to ~60 characters, so Google shows it in full
        pageTitle: 'CVB-Office – Das digitale Vermiet-Office für Caravan-Vermieter',
        pageDescription: 'Digitale Vorab-Einweisung und zentrales Vermiet-Cockpit für unabhängige Vermieter.',
    },
    features: [],
    steps: [],
    faqs: [],
    versionHistory: {},
    auditLog: [],
    mediaFiles: [],
};
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}
export function getDb() {
    try {
        if (fs.existsSync(DB_FILE)) {
            const data = fs.readFileSync(DB_FILE, 'utf-8');
            return JSON.parse(data);
        }
    }
    catch (err) {
        console.error('Failed to read db.json, using default database', err);
    }
    saveDb(defaultDatabase);
    return defaultDatabase;
}
export function saveDb(data) {
    try {
        // Write to a temp file first, then rename: a crash can never leave a half-written file
        const tmp = `${DB_FILE}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
        fs.renameSync(tmp, DB_FILE);
    }
    catch (err) {
        console.error('Failed to write db.json', err);
    }
}
export async function initDb() {
    try {
        await prisma.$connect();
        await prisma.$queryRaw `SELECT 1`;
        isConnectedToPostgres = true;
        console.log('✓ Successfully connected to PostgreSQL via Prisma ORM');
        return true;
    }
    catch (err) {
        isConnectedToPostgres = false;
        console.warn('! PostgreSQL connection failed or offline:', err.message);
        console.warn('! Continuing in fallback file-backed mode (backend/data/db.json).');
        return false;
    }
}
