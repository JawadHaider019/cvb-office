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

/**
 * Sign-up form: max 5 requests per hour per visitor (brief 6.3 step 5).
 * This only checks the limit. A request is counted with countSignUpRequest() once it has
 * passed validation, so a visitor fixing typos is never locked out.
 */
const MAX_SIGNUPS_PER_HOUR = 5;
export function requestRateLimiter(req, res, next) {
    const key = clientKey(req);
    const now = Date.now();
    const timestamps = (ipRequestsMap.get(key) || []).filter((t) => t > now - HOUR);
    ipRequestsMap.set(key, timestamps);
    if (timestamps.length >= MAX_SIGNUPS_PER_HOUR) {
        return res.status(429).json({
            success: false,
            error: 'Du hast zu viele Anfragen gesendet. Bitte versuche es in einer Stunde noch einmal.',
        });
    }
    next();
}

/** Count one valid sign-up towards the hourly limit. */
export function countSignUpRequest(req) {
    const key = clientKey(req);
    const timestamps = ipRequestsMap.get(key) || [];
    timestamps.push(Date.now());
    ipRequestsMap.set(key, timestamps);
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

/**
 * Login lock keys (brief 8.2: 15 minutes after 5 wrong tries).
 * - per visitor (any account) and per visitor + account: 5 tries
 * - per account from all visitors together: 25 tries. A high limit on purpose: it stops a
 *   distributed attack, but a stranger who knows the admin email cannot lock the admin out
 *   with a few wrong passwords.
 */
const ACCOUNT_WIDE_MAX_FAILS = 25;
function loginKeys(req) {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const ip = clientKey(req);
    const keys = [{ key: `ip:${ip}`, max: MAX_LOGIN_FAILS, visitor: true }];
    if (email) {
        keys.push({ key: `ipacct:${ip}:${email}`, max: MAX_LOGIN_FAILS, visitor: true });
        keys.push({ key: `acct:${email}`, max: ACCOUNT_WIDE_MAX_FAILS, visitor: false });
    }
    return keys;
}

/** Refuses login while one of the locks is active. */
export function checkAdminLockout(req, res, next) {
    const now = Date.now();
    for (const { key } of loginKeys(req)) {
        const d = loginFailures.get(key);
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

/** Registers a failed login. Returns { locked, remaining } (remaining = tries left for this visitor). */
export function registerLoginFailure(req) {
    const now = Date.now();
    let locked = false;
    let remaining = MAX_LOGIN_FAILS;
    for (const { key, max, visitor } of loginKeys(req)) {
        const d = loginFailures.get(key);
        const count = (d && (!d.lockUntil || d.lockUntil < now) ? d.count : 0) + 1;
        const lockUntil = count >= max ? now + LOCK_MS : null;
        loginFailures.set(key, { count: lockUntil ? 0 : count, lockUntil, last: now });
        if (lockUntil) locked = true;
        if (visitor) remaining = Math.min(remaining, Math.max(0, max - count));
    }
    return { locked, remaining };
}

export function clearLoginFailures(req) {
    for (const { key } of loginKeys(req)) loginFailures.delete(key);
}
