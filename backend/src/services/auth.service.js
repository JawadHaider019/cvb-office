import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { prisma, isConnectedToPostgres } from '../config/db.js';

/**
 * Admin users and sessions.
 *
 * - Users live in the AdminUser table (PostgreSQL) or, in file mode, in data/auth.json
 *   (git-ignored, never in the repository).
 * - Passwords: bcrypt, at least 12 characters (brief 8.4).
 * - Sessions: signed, HttpOnly cookie. Ends after 8 hours without activity (sliding).
 *   Changing the password ends all other sessions.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_FILE = path.resolve(__dirname, '../../data/auth.json');

export const MIN_PASSWORD_LENGTH = 12;
export const SESSION_IDLE_MS = 8 * 60 * 60 * 1000;
export const SESSION_COOKIE = 'cvb_admin';
const RESET_TTL_MS = 60 * 60 * 1000;

let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
    sessionSecret = crypto.randomBytes(48).toString('hex');
    console.warn('! SESSION_SECRET fehlt oder ist zu kurz (min. 32 Zeichen). Es wird ein zufälliger Schlüssel verwendet; Admin-Sitzungen enden bei jedem Neustart.');
}

// ---------------------------------------------------------------------------
// User store
// ---------------------------------------------------------------------------
function readFileUsers() {
    try {
        if (fs.existsSync(AUTH_FILE)) {
            const data = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
            return Array.isArray(data.users) ? data.users : [];
        }
    }
    catch (e) {
        console.error('Failed to read auth.json', e);
    }
    return [];
}
function writeFileUsers(users) {
    fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
    fs.writeFileSync(AUTH_FILE, JSON.stringify({ users }, null, 2), { encoding: 'utf-8', mode: 0o600 });
}

export async function findUserByEmail(email) {
    const e = String(email || '').trim().toLowerCase();
    if (!e) return null;
    if (isConnectedToPostgres) {
        return prisma.adminUser.findUnique({ where: { email: e } });
    }
    return readFileUsers().find((u) => u.email === e) || null;
}

export async function findUserById(id) {
    if (!id) return null;
    if (isConnectedToPostgres) {
        return prisma.adminUser.findUnique({ where: { id } });
    }
    return readFileUsers().find((u) => u.id === id) || null;
}

export async function countUsers() {
    if (isConnectedToPostgres) return prisma.adminUser.count();
    return readFileUsers().length;
}

async function updateUser(id, patch) {
    if (isConnectedToPostgres) {
        return prisma.adminUser.update({ where: { id }, data: patch });
    }
    const users = readFileUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    users[idx] = { ...users[idx], ...patch };
    writeFileUsers(users);
    return users[idx];
}

export function validatePasswordStrength(password) {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
        return `Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.`;
    }
    if (password.length > 200) {
        return 'Das Passwort ist zu lang.';
    }
    return null;
}

export async function createUser(email, password) {
    const e = String(email || '').trim().toLowerCase();
    const err = validatePasswordStrength(password);
    if (err) throw new Error(err);
    if (await findUserByEmail(e)) throw new Error('Diesen Benutzer gibt es bereits.');
    const password_hash = await bcrypt.hash(password, 12);
    if (isConnectedToPostgres) {
        return prisma.adminUser.create({ data: { email: e, password_hash } });
    }
    const users = readFileUsers();
    const user = { id: crypto.randomUUID(), email: e, password_hash, created_at: new Date().toISOString(), last_login: null };
    users.push(user);
    writeFileUsers(users);
    return user;
}

/** Create the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when no admin exists yet. */
export async function ensureInitialAdmin() {
    try {
        if ((await countUsers()) > 0) return;
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;
        if (!email || !password) {
            console.warn('! Kein Admin-Benutzer vorhanden. Setze ADMIN_EMAIL und ADMIN_PASSWORD (min. 12 Zeichen) oder führe "npm run admin:create" aus.');
            return;
        }
        if (validatePasswordStrength(password)) {
            console.warn(`! ADMIN_PASSWORD ist kürzer als ${MIN_PASSWORD_LENGTH} Zeichen. Admin-Benutzer wurde NICHT angelegt.`);
            return;
        }
        await createUser(email, password);
        console.log(`✓ Erster Admin-Benutzer angelegt: ${email.toLowerCase()}`);
    }
    catch (e) {
        console.error('Failed to create initial admin user:', e.message);
    }
}

// A dummy hash so login timing does not reveal whether an email exists
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-not-a-password', 10);

export async function verifyCredentials(email, password) {
    if (typeof password !== 'string' || !password || password.length > 200) return null;
    const user = await findUserByEmail(email);
    const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) return null;
    await updateUser(user.id, { last_login: isConnectedToPostgres ? new Date() : new Date().toISOString() });
    return user;
}

export async function setPassword(userId, newPassword) {
    const err = validatePasswordStrength(newPassword);
    if (err) throw new Error(err);
    const password_hash = await bcrypt.hash(newPassword, 12);
    return updateUser(userId, { password_hash });
}

export async function setEmail(userId, newEmail) {
    const e = String(newEmail || '').trim().toLowerCase();
    const existing = await findUserByEmail(e);
    if (existing && existing.id !== userId) throw new Error('Diese E-Mail-Adresse wird bereits verwendet.');
    return updateUser(userId, { email: e });
}

// ---------------------------------------------------------------------------
// Sessions (stateless, HMAC-signed)
// ---------------------------------------------------------------------------
const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (data) => crypto.createHmac('sha256', sessionSecret).update(data).digest('base64url');

/** Password fingerprint: changes when the password changes, which ends old sessions. */
const pwVersion = (user) => crypto.createHash('sha256').update(user.password_hash).digest('base64url').slice(0, 16);

// ---------------------------------------------------------------------------
// Logged-out sessions. Every session has an id (sid) that stays the same when the cookie is
// refreshed. On logout the sid is stored here until no token for it can still be valid
// (8 hours), so a copied cookie stops working right away. Kept in data/ to survive restarts.
// ---------------------------------------------------------------------------
const REVOKED_FILE = path.resolve(__dirname, '../../data/revoked_sessions.json');
let revokedSessions = null; // sid -> time until which it is blocked

function loadRevoked() {
    if (revokedSessions) return revokedSessions;
    revokedSessions = new Map();
    try {
        if (fs.existsSync(REVOKED_FILE)) {
            for (const [sid, until] of Object.entries(JSON.parse(fs.readFileSync(REVOKED_FILE, 'utf-8')))) {
                if (until > Date.now()) revokedSessions.set(sid, until);
            }
        }
    }
    catch (e) {
        console.error('Failed to read revoked_sessions.json', e);
    }
    return revokedSessions;
}

export function revokeSession(sid) {
    if (typeof sid !== 'string' || !sid) return;
    const map = loadRevoked();
    const now = Date.now();
    for (const [k, until] of map) if (until < now) map.delete(k);
    map.set(sid, now + SESSION_IDLE_MS);
    try {
        fs.mkdirSync(path.dirname(REVOKED_FILE), { recursive: true });
        fs.writeFileSync(REVOKED_FILE, JSON.stringify(Object.fromEntries(map)), { encoding: 'utf-8', mode: 0o600 });
    }
    catch (e) {
        console.error('Failed to write revoked_sessions.json', e);
    }
}

function isRevoked(sid) {
    const until = sid ? loadRevoked().get(sid) : undefined;
    return Boolean(until && until > Date.now());
}

export function issueSessionToken(user, sid = crypto.randomUUID()) {
    const payload = b64(JSON.stringify({ uid: user.id, sid, pv: pwVersion(user), purpose: 'session', exp: Date.now() + SESSION_IDLE_MS }));
    return `${payload}.${sign(payload)}`;
}

export async function verifySessionToken(token) {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    const expected = sign(payload);
    const a = Buffer.from(sig || '');
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    let data;
    try {
        data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    }
    catch {
        return null;
    }
    if (!data?.uid || typeof data.exp !== 'number' || data.exp < Date.now()) return null;
    // Only real session tokens: a "password ok, code missing" token must never count as a login
    if (data.purpose !== 'session') return null;
    if (isRevoked(data.sid)) return null;
    const user = await findUserById(data.uid);
    if (!user || pwVersion(user) !== data.pv) return null;
    return { user, exp: data.exp, sid: data.sid };
}

export function sessionCookieOptions() {
    const secure = process.env.COOKIE_SECURE
        ? process.env.COOKIE_SECURE === 'true'
        : process.env.NODE_ENV === 'production';
    return { secure };
}

export function buildSessionCookie(token) {
    const { secure } = sessionCookieOptions();
    const maxAge = Math.floor(SESSION_IDLE_MS / 1000);
    return `${SESSION_COOKIE}=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function clearSessionCookie() {
    const { secure } = sessionCookieOptions();
    return `${SESSION_COOKIE}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function readCookie(req, name) {
    const header = req.headers.cookie;
    if (!header) return null;
    for (const part of header.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1) continue;
        if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
    }
    return null;
}

// ---------------------------------------------------------------------------
// More admin users (brief 8.2 "More users")
// ---------------------------------------------------------------------------
export async function listUsers() {
    const users = isConnectedToPostgres ? await prisma.adminUser.findMany({ orderBy: { created_at: 'asc' } }) : readFileUsers();
    return users.map((u) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at instanceof Date ? u.created_at.toISOString() : u.created_at,
        last_login: u.last_login instanceof Date ? u.last_login.toISOString() : (u.last_login || null),
        two_step: Boolean(u.two_step_secret),
    }));
}

export async function deleteUser(id) {
    if (isConnectedToPostgres) {
        await prisma.adminUser.delete({ where: { id } });
        return true;
    }
    const users = readFileUsers();
    const next = users.filter((u) => u.id !== id);
    if (next.length === users.length) return false;
    writeFileUsers(next);
    return true;
}

// ---------------------------------------------------------------------------
// Two-step login (TOTP, RFC 6238: 6 digits, 30 seconds, SHA-1 — works with every authenticator app)
// ---------------------------------------------------------------------------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buf) {
    let bits = 0;
    let value = 0;
    let out = '';
    for (const byte of buf) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            out += B32[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) out += B32[(value << (5 - bits)) & 31];
    return out;
}

function base32Decode(str) {
    const clean = String(str).toUpperCase().replace(/[^A-Z2-7]/g, '');
    let bits = 0;
    let value = 0;
    const out = [];
    for (const ch of clean) {
        value = (value << 5) | B32.indexOf(ch);
        bits += 5;
        if (bits >= 8) {
            out.push((value >>> (bits - 8)) & 255);
            bits -= 8;
        }
    }
    return Buffer.from(out);
}

function totpAt(secret, step) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const hmac = crypto.createHmac('sha1', base32Decode(secret)).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 15;
    const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000;
    return String(code).padStart(6, '0');
}

/** Exposed for tests only: the current code for a secret. */
export function currentTotp(secret, at = Date.now()) {
    return totpAt(secret, Math.floor(at / 30000));
}

const usedSteps = new Map(); // uid -> last accepted time step (no code can be used twice)

/** Accepts the current code and one step before/after (clock drift). */
export function verifyTotp(secret, code, uid) {
    if (!secret || typeof code !== 'string' || !/^\d{6}$/.test(code.replace(/\s/g, ''))) return false;
    const c = code.replace(/\s/g, '');
    const now = Math.floor(Date.now() / 30000);
    for (const step of [now - 1, now, now + 1]) {
        const expected = Buffer.from(totpAt(secret, step));
        if (crypto.timingSafeEqual(expected, Buffer.from(c))) {
            if (uid && (usedSteps.get(uid) ?? -1) >= step) return false;
            if (uid) usedSteps.set(uid, step);
            return true;
        }
    }
    return false;
}

const pendingSetups = new Map(); // uid -> { secret, exp }

export function startTwoStepSetup(user) {
    const secret = base32Encode(crypto.randomBytes(20));
    pendingSetups.set(user.id, { secret, exp: Date.now() + 10 * 60 * 1000 });
    const label = encodeURIComponent(`CVB-Office:${user.email}`);
    return {
        secret,
        otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('CVB-Office')}&algorithm=SHA1&digits=6&period=30`,
    };
}

export async function confirmTwoStepSetup(user, code) {
    const pending = pendingSetups.get(user.id);
    if (!pending || pending.exp < Date.now()) return { ok: false, error: 'Die Einrichtung ist abgelaufen. Bitte starte sie neu.' };
    if (!verifyTotp(pending.secret, code, user.id)) return { ok: false, error: 'Der Code stimmt nicht. Bitte gib den aktuellen 6-stelligen Code aus der App ein.' };
    pendingSetups.delete(user.id);
    await updateUser(user.id, { two_step_secret: pending.secret });
    return { ok: true };
}

export async function disableTwoStep(userId) {
    return updateUser(userId, { two_step_secret: null });
}

/** Short-lived proof that the password was correct, while the code is still missing (5 minutes). */
export function issuePendingLoginToken(user) {
    const payload = b64(JSON.stringify({ uid: user.id, pv: pwVersion(user), purpose: '2fa', exp: Date.now() + 5 * 60 * 1000 }));
    return `${payload}.${sign(payload)}`;
}

export async function verifyPendingLoginToken(token) {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    const a = Buffer.from(sig || '');
    const b = Buffer.from(sign(payload));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    let data;
    try {
        data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    }
    catch {
        return null;
    }
    if (data?.purpose !== '2fa' || data.exp < Date.now()) return null;
    const user = await findUserById(data.uid);
    if (!user || pwVersion(user) !== data.pv) return null;
    return user;
}

// ---------------------------------------------------------------------------
// Password reset tokens (in memory, valid for 1 hour, single use)
// ---------------------------------------------------------------------------
const resetTokens = new Map(); // sha256(token) -> { uid, exp }

export function createResetToken(user) {
    const token = crypto.randomBytes(32).toString('base64url');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    // Only one active link per user
    for (const [h, v] of resetTokens) if (v.uid === user.id) resetTokens.delete(h);
    resetTokens.set(hash, { uid: user.id, exp: Date.now() + RESET_TTL_MS });
    return token;
}

export function consumeResetToken(token) {
    if (typeof token !== 'string' || token.length > 200) return null;
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const entry = resetTokens.get(hash);
    resetTokens.delete(hash);
    if (!entry || entry.exp < Date.now()) return null;
    return entry.uid;
}
