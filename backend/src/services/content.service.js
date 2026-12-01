import { prisma, isConnectedToPostgres, getDb, saveDb } from '../config/db.js';

/**
 * Site content storage.
 *
 * Editable parts ("sections"):
 *   content          free texts, images, benefit/audience lists (object)
 *   priceSettings    prices + note text (object)
 *   generalSettings  links, emails, SEO texts (object)
 *   features, steps, faqs  ordered lists (arrays)
 *
 * File mode: everything lives in data/db.json.
 * PostgreSQL mode: each content key is a ContentBlock row; the settings objects and the
 * lists are stored as JSON ContentBlocks ("settings:*", "list:*"). Every write is also
 * mirrored into db.json so the file fallback always has the latest state.
 */

export const SECTION_KEYS = ['content', 'priceSettings', 'generalSettings', 'features', 'steps', 'faqs'];
const LIST_KEYS = ['features', 'steps', 'faqs'];
const BLOCK_KEY = {
    priceSettings: 'settings:prices',
    generalSettings: 'settings:general',
    features: 'list:features',
    steps: 'list:steps',
    faqs: 'list:faqs',
};
const PRIVATE_SETTINGS = ['alertEmail', 'senderName'];
const MAX_VERSIONS = 20;

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
export class ValidationError extends Error {
}

const MAX_STRING = 20000;
const MAX_IMAGE_DATA_URL = 8 * 1024 * 1024;
const DANGEROUS_URL = /^\s*(javascript|vbscript|data(?!:image\/(png|jpe?g|webp|gif|svg\+xml|avif)[;,])):/i;

function cleanValue(value, depth = 0) {
    if (depth > 6) throw new ValidationError('Die Daten sind zu tief verschachtelt.');
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) throw new ValidationError('Ungültige Zahl.');
        return value;
    }
    if (typeof value === 'string') {
        // Browsers ignore tabs, line breaks and control characters inside a URL scheme
        // ("java\tscript:"), so check the value with those removed as well
        if (DANGEROUS_URL.test(value) || DANGEROUS_URL.test(value.replace(/[\s\u0000-\u001F]+/g, ''))) {
            throw new ValidationError('Dieser Link ist nicht erlaubt.');
        }
        const isImage = value.startsWith('data:image/');
        if (value.length > (isImage ? MAX_IMAGE_DATA_URL : MAX_STRING)) {
            throw new ValidationError('Ein Text ist zu lang.');
        }
        // Remove invisible control characters (keep line breaks and tabs)
        return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    }
    if (Array.isArray(value)) {
        if (value.length > 100) throw new ValidationError('Zu viele Einträge in einer Liste.');
        return value.map((v) => cleanValue(v, depth + 1));
    }
    if (typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
            if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
            if (k.length > 100) throw new ValidationError('Ungültiger Feldname.');
            out[k] = cleanValue(v, depth + 1);
        }
        return out;
    }
    throw new ValidationError('Ungültige Daten.');
}

function parsePrice(v, label) {
    const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 100000) {
        throw new ValidationError(`Bitte gib einen gültigen Betrag für "${label}" ein.`);
    }
    return Math.round(n * 100) / 100;
}

const EMAIL_RE = /^[^\s@<>()"',;]+@[^\s@<>()"',;]+\.[^\s@<>()"',;]+$/;

/** Validates and normalises an update coming from the admin panel. */
export function validateSitePatch(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError('Ungültige Daten.');
    const patch = {};
    for (const key of SECTION_KEYS) {
        if (body[key] === undefined) continue;
        const value = cleanValue(body[key]);
        if (LIST_KEYS.includes(key)) {
            if (!Array.isArray(value)) throw new ValidationError('Ungültige Liste.');
            if (!value.every((item) => item && typeof item === 'object' && !Array.isArray(item))) {
                throw new ValidationError('Ungültiger Listeneintrag.');
            }
        }
        else if (!value || typeof value !== 'object' || Array.isArray(value)) {
            throw new ValidationError('Ungültige Daten.');
        }
        patch[key] = value;
    }
    if (patch.priceSettings) {
        const p = patch.priceSettings;
        if (p.monthlyNet !== undefined) p.monthlyNet = parsePrice(p.monthlyNet, 'Preis pro Monat');
        if (p.yearlyNet !== undefined) p.yearlyNet = parsePrice(p.yearlyNet, 'Preis pro Jahr');
    }
    if (patch.generalSettings) {
        const g = patch.generalSettings;
        if (g.alertEmail !== undefined) {
            const list = String(g.alertEmail).split(/[,;\s]+/).filter(Boolean);
            if (list.length === 0 || !list.every((e) => EMAIL_RE.test(e))) {
                throw new ValidationError('Bitte gib eine gültige E-Mail-Adresse für Benachrichtigungen ein.');
            }
        }
        if (g.contactEmail !== undefined && g.contactEmail !== '' && !EMAIL_RE.test(String(g.contactEmail))) {
            throw new ValidationError('Bitte gib eine gültige Kontakt-E-Mail-Adresse ein.');
        }
    }
    if (Object.keys(patch).length === 0) throw new ValidationError('Keine Änderungen übermittelt.');
    return patch;
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------
function parseJson(str, fallback) {
    try {
        return JSON.parse(str);
    }
    catch {
        return fallback;
    }
}

/**
 * All stored site data. Sign-up requests are only loaded when asked for
 * (admin request list): the public page must not slow down as leads grow.
 */
export async function fetchFullSiteData({ includeRequests = false } = {}) {
    const fallback = getDb();
    if (!isConnectedToPostgres) {
        return fallback;
    }
    try {
        const [contentBlocks, settings, features, steps, faqs, requests] = await Promise.all([
            prisma.contentBlock.findMany(),
            prisma.setting.findMany(),
            prisma.featureCard.findMany({ orderBy: { sort_order: 'asc' } }),
            prisma.stepItem.findMany({ orderBy: { number: 'asc' } }),
            prisma.faqItem.findMany({ orderBy: { sort_order: 'asc' } }),
            includeRequests ? prisma.signUpRequest.findMany({ orderBy: { created_at: 'desc' } }) : Promise.resolve(null),
        ]);

        const blocks = new Map(contentBlocks.map((b) => [b.key, b]));
        const content = { ...fallback.content };
        for (const b of contentBlocks) {
            if (b.key.includes(':')) continue; // settings:* and list:* are handled below
            content[b.key] = b.type === 'json' ? parseJson(b.value, b.value) : b.value;
        }

        // Legacy key/value settings (seeded rows) as a base, JSON blocks win
        const s = Object.fromEntries(settings.map((x) => [x.key, x.value]));
        const legacyPrices = {
            ...(s.monthly_net_per_vehicle ? { monthlyNet: parseFloat(s.monthly_net_per_vehicle) } : {}),
            ...(s.yearly_net_per_vehicle ? { yearlyNet: parseFloat(s.yearly_net_per_vehicle) } : {}),
            ...(s.price_note_text ? { noteText: s.price_note_text } : {}),
        };
        const legacyGeneral = {
            ...(s.alert_email ? { alertEmail: s.alert_email } : {}),
            ...(s.sender_name ? { senderName: s.sender_name } : {}),
            ...(s.trial_link ? { trialLink: s.trial_link } : {}),
            ...(s.cvb_website_link ? { cvbWebsiteLink: s.cvb_website_link } : {}),
            ...(s.contact_email ? { contactEmail: s.contact_email } : {}),
            ...(s.page_title ? { pageTitle: s.page_title } : {}),
            ...(s.page_description ? { pageDescription: s.page_description } : {}),
        };
        const jsonBlock = (key) => (blocks.has(key) ? parseJson(blocks.get(key).value, null) : null);

        const priceSettings = { ...fallback.priceSettings, ...legacyPrices, ...(jsonBlock(BLOCK_KEY.priceSettings) || {}) };
        const generalSettings = { ...fallback.generalSettings, ...legacyGeneral, ...(jsonBlock(BLOCK_KEY.generalSettings) || {}) };
        const pickList = (key, tableRows) => jsonBlock(BLOCK_KEY[key]) || (tableRows.length > 0 ? tableRows : fallback[key]);

        return {
            content,
            priceSettings,
            generalSettings,
            features: pickList('features', features),
            steps: pickList('steps', steps),
            faqs: pickList('faqs', faqs),
            requests: requests === null ? undefined : requests.map((r) => ({
                ...r,
                created_at: r.created_at.toISOString(),
                price_consent_at: r.price_consent_at.toISOString(),
                privacy_consent_at: r.privacy_consent_at.toISOString(),
                status: r.status || 'neu',
            })),
            versionHistory: fallback.versionHistory || {},
            auditLog: fallback.auditLog || [],
        };
    }
    catch (e) {
        console.error('Error fetching data from PostgreSQL, using fallback:', e);
        return fallback;
    }
}

/** The data the public page needs. Private settings only for a logged-in admin. */
export async function fetchPublicSiteData({ includePrivate = false } = {}) {
    const data = await fetchFullSiteData();
    const generalSettings = { ...data.generalSettings };
    if (!includePrivate) {
        for (const k of PRIVATE_SETTINGS) delete generalSettings[k];
    }
    // Lists are sent with their "visible" flag and the page hides those items itself.
    // (Filtering here would turn "all hidden" into an empty list, and the page would then
    // fall back to the built-in default texts.)
    return {
        content: data.content,
        priceSettings: data.priceSettings,
        generalSettings,
        features: data.features || [],
        steps: data.steps || [],
        faqs: data.faqs || [],
    };
}

// ---------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------
async function writeBlock(key, value, type, user) {
    const valStr = typeof value === 'string' ? value : JSON.stringify(value);
    await prisma.contentBlock.upsert({
        where: { key },
        update: { value: valStr, type, updated_by: user },
        create: { key, value: valStr, type, updated_by: user },
    });
}

async function recordVersionPg(key, value, user) {
    await prisma.contentVersion.create({ data: { block_key: key, value: JSON.stringify(value), saved_by: user } });
    const old = await prisma.contentVersion.findMany({
        where: { block_key: key },
        orderBy: { saved_at: 'desc' },
        skip: MAX_VERSIONS,
        select: { id: true },
    });
    if (old.length) await prisma.contentVersion.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
}

/**
 * Apply an admin update. Stores the previous value of each changed part as a version
 * (last 20 kept) and writes an audit log entry (brief 8.2 / 8.4).
 */
// Saves run one after another, so parallel saves cannot overwrite each other
let saveQueue = Promise.resolve();

export function applySiteUpdate(patch, user, action = 'save') {
    const run = saveQueue.then(() => applySiteUpdateNow(patch, user, action));
    saveQueue = run.catch(() => { });
    return run;
}

async function applySiteUpdateNow(patch, user, action) {
    const current = await fetchFullSiteData();
    const now = new Date().toISOString();
    const changes = [];

    for (const key of Object.keys(patch)) {
        const previous = current[key];
        const next = LIST_KEYS.includes(key) ? patch[key] : { ...(previous || {}), ...patch[key] };
        changes.push({ key, previous, next });
        if (isConnectedToPostgres) {
            if (previous !== undefined) await recordVersionPg(key, previous, user);
            if (key === 'content') {
                for (const [k, v] of Object.entries(patch.content)) {
                    await writeBlock(k, v, typeof v === 'string' ? 'text' : 'json', user);
                }
            }
            else {
                await writeBlock(BLOCK_KEY[key], next, 'json', user);
                // Dual-write to relational tables so pgAdmin / SQL queries show live state
                if (key === 'priceSettings') {
                    if (next.monthlyNet !== undefined) {
                        await prisma.setting.upsert({
                            where: { key: 'monthly_net_per_vehicle' },
                            update: { value: String(next.monthlyNet) },
                            create: { key: 'monthly_net_per_vehicle', value: String(next.monthlyNet) },
                        }).catch(() => {});
                    }
                    if (next.yearlyNet !== undefined) {
                        await prisma.setting.upsert({
                            where: { key: 'yearly_net_per_vehicle' },
                            update: { value: String(next.yearlyNet) },
                            create: { key: 'yearly_net_per_vehicle', value: String(next.yearlyNet) },
                        }).catch(() => {});
                    }
                    if (next.noteText !== undefined) {
                        await prisma.setting.upsert({
                            where: { key: 'price_note_text' },
                            update: { value: String(next.noteText) },
                            create: { key: 'price_note_text', value: String(next.noteText) },
                        }).catch(() => {});
                    }
                } else if (key === 'generalSettings') {
                    const mapping = {
                        alertEmail: 'alert_email',
                        senderName: 'sender_name',
                        trialLink: 'trial_link',
                        cvbWebsiteLink: 'cvb_website_link',
                        contactEmail: 'contact_email',
                        pageTitle: 'page_title',
                        pageDescription: 'page_description',
                    };
                    for (const [prop, sKey] of Object.entries(mapping)) {
                        if (next[prop] !== undefined) {
                            await prisma.setting.upsert({
                                where: { key: sKey },
                                update: { value: String(next[prop]) },
                                create: { key: sKey, value: String(next[prop]) },
                            }).catch(() => {});
                        }
                    }
                } else if (key === 'faqs' && Array.isArray(next)) {
                    for (let i = 0; i < next.length; i++) {
                        const item = next[i];
                        if (item && item.id && item.question) {
                            await prisma.faqItem.upsert({
                                where: { id: String(item.id) },
                                update: { question: item.question, answer: item.answer || '', sort_order: i, visible: item.visible !== false },
                                create: { id: String(item.id), question: item.question, answer: item.answer || '', sort_order: i, visible: item.visible !== false },
                            }).catch(() => {});
                        }
                    }
                } else if (key === 'features' && Array.isArray(next)) {
                    for (let i = 0; i < next.length; i++) {
                        const item = next[i];
                        if (item && item.id && item.title) {
                            await prisma.featureCard.upsert({
                                where: { id: String(item.id) },
                                update: { title: item.title, text: item.text || '', icon: item.icon || 'Star', sort_order: i, visible: item.visible !== false },
                                create: { id: String(item.id), title: item.title, text: item.text || '', icon: item.icon || 'Star', sort_order: i, visible: item.visible !== false },
                            }).catch(() => {});
                        }
                    }
                } else if (key === 'steps' && Array.isArray(next)) {
                    for (let i = 0; i < next.length; i++) {
                        const item = next[i];
                        if (item && item.id && item.title) {
                            await prisma.stepItem.upsert({
                                where: { id: String(item.id) },
                                update: { title: item.title, text: item.text || '', icon: item.icon || 'Step', number: item.number || (i + 1), visible: item.visible !== false },
                                create: { id: String(item.id), title: item.title, text: item.text || '', icon: item.icon || 'Step', number: item.number || (i + 1), visible: item.visible !== false },
                            }).catch(() => {});
                        }
                    }
                }
            }
        }
    }

    // File store / mirror: read, change and write without any pause in between
    const db = getDb();
    if (!db.versionHistory) db.versionHistory = {};
    if (!Array.isArray(db.auditLog)) db.auditLog = [];
    for (const { key, previous, next } of changes) {
        if (previous !== undefined) {
            db.versionHistory[key] = [{ timestamp: now, value: previous, saved_by: user }, ...(db.versionHistory[key] || [])].slice(0, MAX_VERSIONS);
        }
        db[key] = next;
    }
    db.auditLog = [{ at: now, user, action, parts: Object.keys(patch) }, ...db.auditLog].slice(0, 500);
    saveDb(db);
    console.log(`[Audit] ${now} ${user} ${action}: ${Object.keys(patch).join(', ')}`);
}

export async function fetchVersions(key) {
    if (!SECTION_KEYS.includes(key)) return [];
    if (isConnectedToPostgres) {
        try {
            const versions = await prisma.contentVersion.findMany({
                where: { block_key: key },
                orderBy: { saved_at: 'desc' },
                take: MAX_VERSIONS,
            });
            return versions.map((v) => ({
                id: v.id,
                timestamp: v.saved_at.toISOString(),
                value: parseJson(v.value, v.value),
                saved_by: v.saved_by || 'Admin',
            }));
        }
        catch (e) {
            console.error('Error fetching versions from PostgreSQL:', e);
        }
    }
    const db = getDb();
    return (db.versionHistory?.[key] || []).map((v, i) => ({ id: String(i), ...v }));
}

/** Restore a stored version (by id from fetchVersions). The current state is kept as a version. */
export async function restoreSiteVersion(key, versionId, user) {
    if (!SECTION_KEYS.includes(key)) return false;
    const versions = await fetchVersions(key);
    const v = versions.find((x) => String(x.id) === String(versionId));
    if (!v || v.value === undefined || v.value === null) return false;
    const patch = validateSitePatch({ [key]: v.value });
    // Objects are restored as a whole, not merged
    if (!LIST_KEYS.includes(key)) {
        const current = (await fetchFullSiteData())[key] || {};
        for (const k of Object.keys(current)) if (!(k in patch[key])) patch[key][k] = current[k];
    }
    await applySiteUpdate(patch, user, `restore ${key}`);
    return true;
}

// Backward compatibility for older imports
export async function recordVersion() { }
