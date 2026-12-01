import bcrypt from 'bcryptjs';
import { verifyCredentials, issueSessionToken, buildSessionCookie, clearSessionCookie, findUserByEmail, findUserById, createResetToken, consumeResetToken, setPassword, setEmail, validatePasswordStrength, createUser, listUsers, deleteUser, verifyTotp, startTwoStepSetup, confirmTwoStepSetup, disableTwoStep, issuePendingLoginToken, verifyPendingLoginToken, revokeSession, } from '../services/auth.service.js';
import { registerLoginFailure, clearLoginFailures } from '../middlewares/rateLimiter.middleware.js';
import { sendPasswordResetEmail } from '../services/email.service.js';
import { fetchFullSiteData } from '../services/content.service.js';

const EMAIL_RE = /^[^\s@<>()"',;]+@[^\s@<>()"',;]+\.[^\s@<>()"',;]+$/;
const publicUser = (u) => ({ email: u.email, role: 'admin', twoStep: Boolean(u.two_step_secret) });

/** A failed login step counts towards the 15-minute lock (per visitor and per account). */
function failLogin(req, res, wrongText) {
    const { locked, remaining } = registerLoginFailure(req);
    if (locked) {
        return res.status(429).json({ success: false, error: '5 Fehlversuche erreicht. Der Zugang ist für 15 Minuten gesperrt.' });
    }
    return res.status(401).json({ success: false, error: `${wrongText} Noch ${remaining} Versuche.` });
}

function startSession(res, user, how) {
    res.append('Set-Cookie', buildSessionCookie(issueSessionToken(user)));
    console.log(`[Audit] ${new Date().toISOString()} login ${user.email}${how ? ` (${how})` : ''}`);
    res.json({ success: true, user: publicUser(user), message: 'Erfolgreich angemeldet' });
}

export async function login(req, res) {
    const { email, password } = req.body || {};
    const user = typeof email === 'string' ? await verifyCredentials(email, password) : null;
    if (!user) {
        return failLogin(req, res, 'E-Mail oder Passwort ist falsch.');
    }
    // Two-step login: password is right, now the code from the app is needed.
    // Failures are not reset yet, so guessing codes still runs into the lock.
    if (user.two_step_secret) {
        return res.json({ success: true, twoStepRequired: true, pendingToken: issuePendingLoginToken(user) });
    }
    clearLoginFailures(req);
    startSession(res, user);
}

/** Second step: the 6-digit code from the authenticator app (send the email too, for the per-account lock). */
export async function loginVerifyCode(req, res) {
    const { pendingToken, code } = req.body || {};
    const user = await verifyPendingLoginToken(pendingToken);
    if (!user) {
        return res.status(401).json({ success: false, expired: true, error: 'Die Anmeldung ist abgelaufen. Bitte melde Dich erneut an.' });
    }
    if (!verifyTotp(user.two_step_secret, String(code || ''), user.id)) {
        return failLogin(req, res, 'Der Code stimmt nicht.');
    }
    clearLoginFailures(req);
    startSession(res, user, 'two-step');
}

export function logout(req, res) {
    // End this session on the server too, so a copied cookie cannot be used any more
    if (req.admin?.sid) revokeSession(req.admin.sid);
    res.append('Set-Cookie', clearSessionCookie());
    res.json({ success: true, message: 'Erfolgreich abgemeldet' });
}

export async function me(req, res) {
    // "Not logged in" is a normal answer for visitors, not an error (no red console entry)
    if (!req.admin) {
        return res.json({ success: true, user: null });
    }
    const user = await findUserById(req.admin.id);
    res.json({ success: true, user: { email: req.admin.email, role: 'admin', twoStep: Boolean(user?.two_step_secret) } });
}

// ---------------------------------------------------------------------------
// Two-step login settings (Account screen)
// ---------------------------------------------------------------------------
export async function twoStepSetup(req, res) {
    const user = await findUserById(req.admin.id);
    if (!user) return res.status(401).json({ success: false, error: 'Bitte melde Dich erneut an.' });
    if (user.two_step_secret) return res.status(400).json({ success: false, error: 'Die Zwei-Schritt-Anmeldung ist bereits aktiv.' });
    res.json({ success: true, ...startTwoStepSetup(user) });
}

export async function twoStepEnable(req, res) {
    const user = await findUserById(req.admin.id);
    if (!user) return res.status(401).json({ success: false, error: 'Bitte melde Dich erneut an.' });
    const result = await confirmTwoStepSetup(user, String(req.body?.code || ''));
    if (!result.ok) return res.status(400).json({ success: false, error: result.error });
    console.log(`[Audit] ${new Date().toISOString()} ${user.email} enabled two-step login`);
    res.json({ success: true, message: 'Zwei-Schritt-Anmeldung ist jetzt aktiv.' });
}

export async function twoStepDisable(req, res) {
    const { currentPassword, code } = req.body || {};
    const user = await findUserById(req.admin.id);
    if (!user) return res.status(401).json({ success: false, error: 'Bitte melde Dich erneut an.' });
    if (!(await bcrypt.compare(String(currentPassword || ''), user.password_hash))) {
        return res.status(400).json({ success: false, error: 'Das aktuelle Passwort ist falsch.' });
    }
    if (user.two_step_secret && !verifyTotp(user.two_step_secret, String(code || ''), user.id)) {
        return res.status(400).json({ success: false, error: 'Der Code stimmt nicht.' });
    }
    await disableTwoStep(user.id);
    console.log(`[Audit] ${new Date().toISOString()} ${user.email} disabled two-step login`);
    res.json({ success: true, message: 'Zwei-Schritt-Anmeldung ist ausgeschaltet.' });
}

// ---------------------------------------------------------------------------
// Admin users (brief 8.2 "More users"; D2: backup admin login for Web Mavien)
// ---------------------------------------------------------------------------
export async function getUsers(req, res) {
    const users = await listUsers();
    res.json(users.map((u) => ({ ...u, self: u.id === req.admin.id })));
}

export async function addUser(req, res) {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = req.body?.password;
    if (!EMAIL_RE.test(email) || email.length > 254) {
        return res.status(400).json({ success: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.' });
    }
    const strengthError = validatePasswordStrength(password);
    if (strengthError) return res.status(400).json({ success: false, error: strengthError });
    if ((await listUsers()).length >= 10) {
        return res.status(400).json({ success: false, error: 'Es sind bereits 10 Admin-Benutzer angelegt.' });
    }
    try {
        await createUser(email, password);
    }
    catch (e) {
        return res.status(400).json({ success: false, error: e.message });
    }
    console.log(`[Audit] ${new Date().toISOString()} ${req.admin.email} added admin user ${email}`);
    res.status(201).json({ success: true, message: 'Admin-Benutzer angelegt.' });
}

export async function removeUser(req, res) {
    const { id } = req.params;
    if (id === req.admin.id) {
        return res.status(400).json({ success: false, error: 'Du kannst Dich nicht selbst löschen.' });
    }
    const users = await listUsers();
    const target = users.find((u) => u.id === id);
    if (!target) return res.status(404).json({ success: false, error: 'Benutzer nicht gefunden.' });
    if (users.length <= 1) return res.status(400).json({ success: false, error: 'Mindestens ein Admin-Benutzer muss bleiben.' });
    await deleteUser(id);
    console.log(`[Audit] ${new Date().toISOString()} ${req.admin.email} removed admin user ${target.email}`);
    res.json({ success: true, message: 'Admin-Benutzer gelöscht.' });
}

/** Always answers the same way, so nobody can find out which emails exist. */
export async function forgotPassword(req, res) {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const answer = { success: true, message: 'Wenn die E-Mail-Adresse bei uns hinterlegt ist, haben wir Dir einen Link zum Zurücksetzen geschickt.' };
    if (!EMAIL_RE.test(email)) return res.json(answer);
    const user = await findUserByEmail(email);
    if (user) {
        const token = createResetToken(user);
        const site = await fetchFullSiteData();
        const sent = await sendPasswordResetEmail(user.email, token, site.generalSettings);
        console.log(`[Audit] ${new Date().toISOString()} password reset requested for ${user.email} (mail ${sent.success ? 'sent' : 'FAILED'})`);
    }
    res.json(answer);
}

export async function resetPassword(req, res) {
    const { token, password } = req.body || {};
    const strengthError = validatePasswordStrength(password);
    if (strengthError) return res.status(400).json({ success: false, error: strengthError });
    const uid = consumeResetToken(token);
    const user = uid ? await findUserById(uid) : null;
    if (!user) {
        return res.status(400).json({ success: false, error: 'Der Link ist ungültig oder abgelaufen. Bitte fordere einen neuen an.' });
    }
    const updated = await setPassword(user.id, password);
    res.append('Set-Cookie', buildSessionCookie(issueSessionToken(updated)));
    console.log(`[Audit] ${new Date().toISOString()} password reset completed for ${user.email}`);
    res.json({ success: true, user: publicUser(updated), message: 'Neues Passwort gespeichert.' });
}

export async function verifyPassword(req, res) {
    const { currentPassword } = req.body || {};
    const user = await findUserById(req.admin.id);
    if (!user) return res.status(401).json({ success: false, error: 'Bitte melde Dich erneut an.' });
    if (!currentPassword || !(await bcrypt.compare(String(currentPassword), user.password_hash))) {
        return res.status(400).json({ success: false, error: 'Das aktuelle Passwort ist falsch.' });
    }
    res.json({ success: true, message: 'Passwort bestätigt.' });
}

export async function changePassword(req, res) {
    const { currentPassword, newPassword } = req.body || {};
    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) return res.status(400).json({ success: false, error: strengthError });
    const user = await findUserById(req.admin.id);
    if (!user) return res.status(401).json({ success: false, error: 'Bitte melde Dich erneut an.' });
    if (!currentPassword || !(await bcrypt.compare(String(currentPassword), user.password_hash))) {
        return res.status(400).json({ success: false, error: 'Das aktuelle Passwort ist falsch.' });
    }
    const updated = await setPassword(user.id, newPassword);
    // All other sessions end; this one gets a fresh cookie
    res.append('Set-Cookie', buildSessionCookie(issueSessionToken(updated)));
    console.log(`[Audit] ${new Date().toISOString()} ${user.email} changed password`);
    res.json({ success: true, message: 'Passwort gespeichert.' });
}

export async function changeEmail(req, res) {
    const { email, currentPassword } = req.body || {};
    const next = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(next) || next.length > 254) {
        return res.status(400).json({ success: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.' });
    }
    const user = await findUserById(req.admin.id);
    if (!user) return res.status(401).json({ success: false, error: 'Bitte melde Dich erneut an.' });
    if (!(await bcrypt.compare(String(currentPassword || ''), user.password_hash))) {
        return res.status(400).json({ success: false, error: 'Das aktuelle Passwort ist falsch.' });
    }
    try {
        const updated = await setEmail(user.id, next);
        console.log(`[Audit] ${new Date().toISOString()} ${user.email} changed login email to ${next}`);
        res.json({ success: true, user: publicUser(updated), message: 'E-Mail-Adresse gespeichert.' });
    }
    catch (e) {
        res.status(400).json({ success: false, error: e.message });
    }
}
