import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma, isConnectedToPostgres, getDb, saveDb } from '../config/db.js';

/**
 * Image uploads (brief 8.2 "Images"). The admin panel resizes and compresses raster
 * images in the browser (max 1800 px, WebP) and sends the result here as a data URL.
 * Files get a random safe name, so replacing an image never breaks an old link.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.resolve(__dirname, '../../uploads'));
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
};
const EXT_TYPE = Object.fromEntries(Object.entries(TYPES).map(([t, e]) => [e, t]));

/** Check the real file content, not only what the browser claims. */
function sniff(buf) {
    if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    if (buf.length > 6 && /^GIF8[79]a$/.test(buf.toString('ascii', 0, 6))) return 'image/gif';
    const head = buf.subarray(0, 1024).toString('utf-8').trimStart().toLowerCase();
    if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'image/svg+xml';
    return null;
}

function svgIsSafe(buf) {
    const s = buf.toString('utf-8').toLowerCase();
    return !/<script|<foreignobject|\son[a-z]+\s*=|javascript:|<iframe|<embed|<object|xlink:href\s*=\s*["']\s*(?!#|data:image)/.test(s);
}

export async function uploadMedia(req, res) {
    const { dataUrl, fileName, alt } = req.body || {};
    const m = typeof dataUrl === 'string' ? /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl) : null;
    if (!m) {
        return res.status(400).json({ success: false, error: 'Bitte wähle ein gültiges Bild (JPG, PNG, WebP, SVG).' });
    }
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length === 0) return res.status(400).json({ success: false, error: 'Die Datei ist leer.' });
    if (buf.length > MAX_BYTES) return res.status(413).json({ success: false, error: 'Die Datei ist zu groß (maximal 10 MB).' });
    const type = sniff(buf);
    if (!type || !TYPES[type]) {
        return res.status(400).json({ success: false, error: 'Dieses Dateiformat ist nicht erlaubt (JPG, PNG, WebP, SVG).' });
    }
    if (type === 'image/svg+xml' && !svgIsSafe(buf)) {
        return res.status(400).json({ success: false, error: 'Diese SVG-Datei enthält nicht erlaubte Inhalte.' });
    }

    const id = crypto.randomUUID();
    const storedName = `${id}.${TYPES[type]}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, storedName), buf);

    const original = String(fileName || storedName).replace(/[^\w.\- ]+/g, '_').slice(0, 120);
    const altText = typeof alt === 'string' ? alt.slice(0, 300) : null;
    const record = { id, file_name: storedName, original_name: original, alt_text: altText, size: buf.length, type, uploaded_at: new Date().toISOString(), uploaded_by: req.admin.email };
    if (isConnectedToPostgres) {
        try {
            await prisma.mediaFile.create({ data: { id, file_name: storedName, alt_text: altText, size: buf.length, type } });
        }
        catch (e) {
            console.error('Failed to record media file in PostgreSQL:', e);
        }
    }
    const db = getDb();
    db.mediaFiles = [record, ...(db.mediaFiles || [])].slice(0, 1000);
    saveDb(db);
    console.log(`[Audit] ${record.uploaded_at} ${req.admin.email} uploaded image ${storedName} (${Math.round(buf.length / 1024)} KB)`);

    res.status(201).json({ success: true, url: `/api/media/${storedName}`, file: record });
}

export function serveMedia(req, res) {
    const name = req.params.file;
    const mm = /^([0-9a-f-]{36})\.(jpg|png|webp|gif|svg)$/.exec(name || '');
    if (!mm) return res.status(404).json({ success: false, error: 'Nicht gefunden' });
    const filePath = path.join(UPLOAD_DIR, name);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, error: 'Nicht gefunden' });
    res.setHeader('Content-Type', EXT_TYPE[mm[2]]);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    // Even if an SVG is opened directly, no script can run
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox");
    fs.createReadStream(filePath).pipe(res);
}
