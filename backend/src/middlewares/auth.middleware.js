import { SESSION_COOKIE, SESSION_IDLE_MS, readCookie, verifySessionToken, issueSessionToken, buildSessionCookie, } from '../services/auth.service.js';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Resolve the admin session (if any) and slide its expiry. Never blocks. */
export async function loadSession(req, res, next) {
    try {
        const token = readCookie(req, SESSION_COOKIE);
        if (token) {
            const session = await verifySessionToken(token);
            if (session) {
                req.admin = { id: session.user.id, email: session.user.email, sid: session.sid };
                // Sliding 8h idle timeout: refresh the cookie at most once a minute
                if (session.exp - Date.now() < SESSION_IDLE_MS - 60 * 1000) {
                    res.append('Set-Cookie', buildSessionCookie(issueSessionToken(session.user, session.sid)));
                }
            }
        }
    }
    catch (e) {
        console.error('Session check failed:', e);
    }
    next();
}

/**
 * Protect admin routes.
 * CSRF protection: the cookie is SameSite=Strict, and every changing request must
 * also carry the custom header "X-CVB-Admin: 1", which other websites cannot send.
 */
export function requireAdmin(req, res, next) {
    if (!req.admin) {
        return res.status(401).json({ success: false, error: 'Bitte melde Dich erneut an.' });
    }
    if (MUTATING.has(req.method) && req.get('X-CVB-Admin') !== '1') {
        return res.status(403).json({ success: false, error: 'Anfrage abgelehnt.' });
    }
    next();
}
