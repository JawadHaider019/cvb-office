import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

/** Escape user-supplied values before they go into HTML email. */
export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** Strip CR/LF so values cannot inject extra mail headers. */
const headerSafe = (v) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim();

export function formatGermanDateTime(date) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return String(date);
    return d.toLocaleString('de-DE', {
        timeZone: 'Europe/Berlin',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }) + ' Uhr';
}

export function parseRecipientList(value) {
    const re = /^[^\s@<>()"',;]+@[^\s@<>()"',;]+\.[^\s@<>()"',;]+$/;
    return String(value || '')
        .split(/[,;\s]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => re.test(s));
}

let cachedTransport = null;
function getTransport() {
    const host = process.env.SMTP_HOST;
    if (!host) return null;
    if (!cachedTransport) {
        const port = parseInt(process.env.SMTP_PORT || '587', 10);
        const user = process.env.SMTP_USER;
        const pass = process.env.SMTP_PASS;

        const transportConfig = {
            host,
            port,
            secure: port === 465,
        };

        // Only attach auth if user and pass are provided (supports passwordless relays)
        if (user && pass) {
            transportConfig.auth = { user, pass };
        } else if (user) {
            transportConfig.auth = { user, pass: '' };
        }

        cachedTransport = nodemailer.createTransport(transportConfig);
    }
    return cachedTransport;
}

/**
 * Sends an email via Resend REST API (https://resend.com).
 * Uses native fetch (Node 18+). Requires RESEND_API_KEY.
 */
async function sendViaResend({ to, subject, text, html, senderName, replyTo }) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return null;

    const recipients = Array.isArray(to) ? to : [to];
    const defaultFrom = 'CVB-Office <Antwort@caravan-vermieter-bund.de>';
    const baseFrom = process.env.RESEND_FROM || process.env.SMTP_FROM || defaultFrom;
    const formattedFrom = senderName && !baseFrom.includes('<')
        ? `"${headerSafe(senderName).replace(/"/g, '')}" <${baseFrom}>`
        : baseFrom;

    const body = {
        from: formattedFrom,
        to: recipients,
        subject: headerSafe(subject),
        text,
        html,
    };
    if (replyTo) body.reply_to = headerSafe(replyTo);

    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey.trim()}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const errorMsg = data?.message || data?.error || `HTTP ${response.status}: ${response.statusText}`;
            console.error('[Resend Fehler] E-Mail konnte nicht gesendet werden:', errorMsg);
            return { success: false, error: errorMsg };
        }

        console.log(`[Resend] E-Mail erfolgreich versendet an ${recipients.join(', ')} (ID: ${data.id})`);
        return { success: true, id: data.id };
    } catch (err) {
        console.error('[Resend Netzwerkfehler]:', err?.message);
        return { success: false, error: err?.message || 'Resend Netzwerkfehler' };
    }
}

/**
 * Sends one email (plain text + simple HTML, brief 9.9).
 * Priority:
 * 1. Resend API (if RESEND_API_KEY is configured)
 * 2. SMTP Transport (if SMTP_HOST is configured)
 * 3. Development simulation (logs to console)
 */
export async function sendMail({ to, subject, text, html, senderName, replyTo }) {
    const recipients = Array.isArray(to) ? to : [to];

    // 1. Check Resend API first
    if (process.env.RESEND_API_KEY) {
        return sendViaResend({ to, subject, text, html, senderName, replyTo });
    }

    // 2. Check SMTP transport
    const transport = getTransport();
    if (!transport) {
        if (process.env.NODE_ENV === 'production') {
            return { success: false, error: 'Kein E-Mail-Dienst (weder RESEND_API_KEY noch SMTP_HOST) konfiguriert.' };
        }
        console.log(`[E-Mail Hinweis] Weder Resend noch SMTP konfiguriert. E-Mail simuliert an ${recipients.join(', ')}: ${subject}`);
        return { success: true, simulated: true };
    }

    try {
        await transport.sendMail({
            from: `"${headerSafe(senderName || 'CVB-Office').replace(/"/g, '')}" <${process.env.SMTP_FROM || 'Antwort@caravan-vermieter-bund.de'}>`,
            to: recipients.join(', '),
            ...(replyTo ? { replyTo: headerSafe(replyTo) } : {}),
            subject: headerSafe(subject),
            text,
            html,
        });
        return { success: true };
    }
    catch (err) {
        console.error('[SMTP Fehler] E-Mail konnte nicht gesendet werden:', err?.message);
        return { success: false, error: err?.message || 'SMTP-Sendefehler' };
    }
}

/** Which transport is actually live: surfaced in /api/health so a missing key is visible. */
export function getEmailMode() {
    if (process.env.RESEND_API_KEY) return 'resend';
    if (process.env.SMTP_HOST) return 'smtp';
    return 'simulation';
}

function adminBaseUrl() {
    return (process.env.PUBLIC_URL || 'https://cvb-office.de').replace(/\/+$/, '');
}

/** Alert email to the client (Appendix C.1). */
export async function sendClientAlertEmail(payload, settings = {}) {
    const { email, vehicleCount, createdAt, priceConsentText } = payload;
    const adminLink = `${adminBaseUrl()}/admin`;
    const when = formatGermanDateTime(createdAt);
    const recipients = parseRecipientList(settings.alertEmail);
    if (recipients.length === 0) recipients.push(...parseRecipientList(process.env.ALERT_EMAIL || 'info@caravan-vermieter-bund.de'));

    const subject = `Neue CVB-Office-Anfrage: ${email} (${vehicleCount} Fahrzeuge)`;

    const text = [
        'Hallo Detlef,',
        '',
        'über cvb-office.de ist eine neue Anfrage eingegangen.',
        '',
        `E-Mail: ${email}`,
        `Anzahl Fahrzeuge: ${vehicleCount}`,
        `Eingegangen am: ${when}`,
        `Preis bestätigt: Ja (${priceConsentText})`,
        '',
        `Zur Anfrage im Admin-Bereich: ${adminLink}`,
        '',
        'Viele Grüße',
        'CVB-Office',
    ].join('\n');

    const row = (label, value, small = false) => `
        <tr>
          <td style="padding:10px;border-bottom:1px solid #e0e0e0;font-weight:bold;width:35%;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:10px;border-bottom:1px solid #e0e0e0;${small ? 'font-size:12px;color:#585828;' : ''}">${escapeHtml(value)}</td>
        </tr>`;

    const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #384808;border-radius:12px;background-color:#F4F2E6;color:#384808;">
      <h2 style="color:#384808;border-bottom:2px solid #A09048;padding-bottom:8px;">Neue CVB-Office-Anfrage</h2>
      <p>Hallo Detlef,</p>
      <p>über <strong>cvb-office.de</strong> ist eine neue Anfrage eingegangen.</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;background-color:#FFFFFF;">
        ${row('E-Mail:', email)}
        ${row('Anzahl Fahrzeuge:', vehicleCount)}
        ${row('Eingegangen am:', when)}
        ${row('Preis bestätigt:', `Ja (${priceConsentText})`, true)}
      </table>
      <p style="margin:20px 0;">
        <a href="${escapeHtml(adminLink)}" style="background-color:#384808;color:#FFFFFF;padding:10px 20px;text-decoration:none;border-radius:999px;font-weight:bold;font-size:13px;">Zur Anfrage im Admin-Bereich</a>
      </p>
      <p style="font-size:12px;color:#585828;margin-top:30px;border-top:1px solid #A09048;padding-top:12px;">Viele Grüße<br/><strong>CVB-Office</strong></p>
    </div>`;

    return sendMail({ to: recipients, subject, text, html, senderName: settings.senderName, replyTo: email });
}


/**
 * Confirmation to the person who filled in the sign-up form, so they know the
 * request arrived. Secondary to the alert email: see createRequest.
 */
export async function sendSignUpConfirmationEmail(payload, settings = {}) {
    const { email, vehicleCount, createdAt, priceConsentText } = payload;
    const when = formatGermanDateTime(createdAt);
    const contactEmail = settings.contactEmail || 'info@caravan-vermieter-bund.de';
    const subject = 'Deine Anfrage bei CVB-Office ist eingegangen';

    const text = [
        'Hallo,',
        '',
        'vielen Dank für Deine Anfrage bei CVB-Office.',
        'Wir haben sie erhalten und melden uns in Kürze bei Dir, um Deinen Zugang einzurichten.',
        '',
        'Deine Angaben:',
        `E-Mail: ${email}`,
        `Anzahl Fahrzeuge: ${vehicleCount}`,
        `Eingegangen am: ${when}`,
        '',
        'Bestätigter Preis:',
        priceConsentText,
        '',
        `Bei Rückfragen erreichst Du uns jederzeit unter ${contactEmail}.`,
        '',
        'Viele Grüße',
        'Dein Team von CVB-Office',
        'Caravan-Vermieter-Bund (CVB)',
    ].join('\n');

    const infoRow = (label, value) => `
        <tr>
          <td style="padding:10px;border-bottom:1px solid #e0e0e0;font-weight:bold;width:35%;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:10px;border-bottom:1px solid #e0e0e0;">${escapeHtml(value)}</td>
        </tr>`;

    const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #384808;border-radius:12px;background-color:#F4F2E6;color:#384808;">
      <h2 style="color:#384808;border-bottom:2px solid #A09048;padding-bottom:8px;">Deine Anfrage ist eingegangen</h2>
      <p>Hallo,</p>
      <p>vielen Dank für Deine Anfrage bei <strong>CVB-Office</strong>. Wir haben sie erhalten und melden uns in Kürze bei Dir, um Deinen Zugang einzurichten.</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;background-color:#FFFFFF;">
        ${infoRow('E-Mail:', email)}
        ${infoRow('Anzahl Fahrzeuge:', vehicleCount)}
        ${infoRow('Eingegangen am:', when)}
      </table>
      <p style="font-size:12px;color:#585828;">${escapeHtml(priceConsentText)}</p>
      <p>Bei Rückfragen erreichst Du uns jederzeit unter <a href="mailto:${escapeHtml(contactEmail)}" style="color:#384808;">${escapeHtml(contactEmail)}</a>.</p>
      <p style="font-size:12px;color:#585828;margin-top:30px;border-top:1px solid #A09048;padding-top:12px;">Viele Grüße<br/><strong>Dein Team von CVB-Office</strong><br/>Caravan-Vermieter-Bund (CVB)</p>
    </div>`;

    return sendMail({ to: email, subject, text, html, senderName: settings.senderName, replyTo: contactEmail });
}
/** Password reset email for the admin. */
export async function sendPasswordResetEmail(to, token, settings = {}) {
    const link = `${adminBaseUrl()}/admin?reset=${encodeURIComponent(token)}`;
    const subject = 'CVB-Office: Passwort zurücksetzen';
    const text = [
        'Hallo,',
        '',
        'für Deinen Zugang zum CVB-Office-Admin-Bereich wurde ein neues Passwort angefordert.',
        'Über diesen Link kannst Du ein neues Passwort festlegen (gültig für 1 Stunde):',
        '',
        link,
        '',
        'Wenn Du das nicht warst, kannst Du diese E-Mail einfach ignorieren.',
        '',
        'Viele Grüße',
        'CVB-Office',
    ].join('\n');
    const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #384808;border-radius:12px;background-color:#F4F2E6;color:#384808;">
      <h2 style="color:#384808;">Passwort zurücksetzen</h2>
      <p>Für Deinen Zugang zum CVB-Office-Admin-Bereich wurde ein neues Passwort angefordert.</p>
      <p style="margin:20px 0;"><a href="${escapeHtml(link)}" style="background-color:#384808;color:#FFFFFF;padding:10px 20px;text-decoration:none;border-radius:999px;font-weight:bold;font-size:13px;">Neues Passwort festlegen</a></p>
      <p style="font-size:12px;color:#585828;">Der Link ist 1 Stunde gültig. Wenn Du das nicht warst, kannst Du diese E-Mail ignorieren.</p>
    </div>`;
    return sendMail({ to, subject, text, html, senderName: settings.senderName });
}
