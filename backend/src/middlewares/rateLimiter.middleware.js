import { clientKey } from './security.middleware.js';

// In-memory limits. Fine for a single server process (see README: run one backend instance).
const ipRequestsMap = new Map();
const loginFailures = new Map(); // key -> { count, lockUntil }

const HOUR = 60 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILS = 5;

// Periodic cleanup so the maps cannot grow forever
setInterval(() => {
    const now = Date.now();
    for (const [k, ts] of ipRequestsMap) {
        const fresh = ts.filter((t) => t > now - HOUR);
        if (fresh.length) ipRequestsMap.set(k, fresh);
        else ipRequestsMap.delete(k);
    }
    for (const [k, v] of loginFailures) {
        if (!v.lockUntil || v.lockUntil < now) {
            if (!v.lockUntil && v.last && v.last > now - HOUR) continue;
            loginFailures.delete(k);
        }
    }
}, 10 * 60 * 1000).unref();

/** Sign-up form: max 5 requests per hour per visitor (brief 6.3 step 5). */
export function requestRateLimiter(req, res, next) {
    const key = clientKey(req);
    const now = Date.now();
    const timestamps = (ipRequestsMap.get(key) || []).filter((t) => t > now - HOUR);
    if (timestamps.length >= 5) {
        ipRequestsMap.set(key, timestamps);
        return res.status(429).json({
            success: false,
            error: 'Du hast zu viele Anfragen gesendet. Bitte versuche es in einer Stunde noch einmal.',
        });
    }
    timestamps.push(now);
    ipRequestsMap.set(key, timestamps);
    next();
}

/** General limiter for sensitive public endpoints (password reset). */
const genericBuckets = new Map();
export function simpleLimiter(max, windowMs) {
    return (req, res, next) => {
        const key = `${req.path}:${clientKey(req)}`;
        const now = Date.now();
        const ts = (genericBuckets.get(key) || []).filter((t) => t > now - windowMs);
        if (ts.length >= max) {
            return res.status(429).json({ success: false, error: 'Zu viele Versuche. Bitte warte etwas und versuche es erneut.' });
        }
        ts.push(now);
        genericBuckets.set(key, ts);
        next();
    };
}

function loginKeys(req) {
    const email = String(req.body?.email || '').trim().toLowerCase();
    return [`ip:${clientKey(req)}`, email ? `acct:${email}` : null].filter(Boolean);
}

/** Login lockout: 15 minutes after 5 wrong tries, per visitor and per account (brief 8.2). */
export function checkAdminLockout(req, res, next) {
    const now = Date.now();
    for (const k of loginKeys(req)) {
        const d = loginFailures.get(k);
        if (d?.lockUntil && now < d.lockUntil) {
            const minutesLeft = Math.ceil((d.lockUntil - now) / 60000);
            return res.status(429).json({
                success: false,
                error: `Zu viele Fehlversuche. Der Zugang ist noch ${minutesLeft} Minuten gesperrt.`,
            });
        }
    }
    next();
}

/** Registers a failed login. Returns { locked, remaining }. */
export function registerLoginFailure(req) {
    const now = Date.now();
    let worst = 0;
    for (const k of loginKeys(req)) {
        const d = loginFailures.get(k);
        const count = (d && (!d.lockUntil || d.lockUntil < now) ? d.count : 0) + 1;
        const lockUntil = count >= MAX_LOGIN_FAILS ? now + LOCK_MS : null;
        loginFailures.set(k, { count: lockUntil ? 0 : count, lockUntil, last: now });
        worst = Math.max(worst, lockUntil ? MAX_LOGIN_FAILS : count);
    }
    return { locked: worst >= MAX_LOGIN_FAILS, remaining: Math.max(0, MAX_LOGIN_FAILS - worst) };
}

export function clearLoginFailures(req) {
    for (const k of loginKeys(req)) loginFailures.delete(k);
}
