import crypto from 'crypto';

/**
 * Security headers for every API response (brief 9.7).
 * The API only returns JSON, CSV and uploaded images, so a very strict CSP is safe here.
 */
export function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'");
    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
}

/**
 * CORS: by default no cross-origin access at all. The frontend talks to the API through
 * the Next.js rewrite (same origin). If the API runs on a different domain, list the
 * allowed origins comma-separated in CORS_ORIGINS.
 */
const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

export function corsPolicy(req, res, next) {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Vary', 'Origin');
        if (req.method === 'OPTIONS') {
            res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CVB-Admin');
            res.setHeader('Access-Control-Max-Age', '600');
            return res.status(204).end();
        }
    }
    next();
}

/** Short-lived, salted hash of the client IP. Full IPs are never stored (brief 9.8). */
const ipSalt = crypto.randomBytes(16).toString('hex');
const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;
let warnedNoClientIp = false;
export function clientKey(req) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    // Next.js does not add the visitor IP itself. Without a reverse proxy (nginx/Caddy) that sets
    // X-Forwarded-For, every visitor looks like 127.0.0.1 and shares one rate limit (see README "Betrieb").
    if (!warnedNoClientIp && process.env.NODE_ENV === 'production' && LOOPBACK.test(ip) && !req.headers['x-forwarded-for']) {
        warnedNoClientIp = true;
        console.warn('! Keine Besucher-IP erkannt (X-Forwarded-For fehlt). Alle Besucher teilen sich ein Formular-Limit und eine Login-Sperre. Reverse-Proxy (nginx/Caddy) mit X-Forwarded-For einrichten, siehe README "Betrieb".');
    }
    return crypto.createHash('sha256').update(ipSalt + ip).digest('hex').slice(0, 32);
}

/** Express "trust proxy" setting. Default: trust only the local Next.js proxy. */
export function trustProxySetting() {
    const v = process.env.TRUST_PROXY;
    if (v === undefined || v === '') return 'loopback';
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^\d+$/.test(v)) return Number(v);
    return v;
}

export function notFoundHandler(req, res) {
    res.status(404).json({ success: false, error: 'Nicht gefunden' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
    if (err?.type === 'entity.parse.failed') {
        return res.status(400).json({ success: false, error: 'Ungültige Anfrage.' });
    }
    if (err?.type === 'entity.too.large') {
        return res.status(413).json({ success: false, error: 'Die Anfrage ist zu groß.' });
    }
    console.error('[API Error]', err);
    res.status(500).json({ success: false, error: 'Interner Serverfehler.' });
}
