import { insertSignUpRequest, updateSignUpRequest, deleteSignUpRequest, getFilteredRequests, generateCsvExport, hasRecentRequest, REQUEST_STATUSES, } from '../services/requests.service.js';
import { fetchFullSiteData } from '../services/content.service.js';
import { sendClientAlertEmail, sendSignUpConfirmationEmail } from '../services/email.service.js';
import { countSignUpRequest } from '../middlewares/rateLimiter.middleware.js';

/**
 * Sign-up form handling lives in this module only, so a later connection
 * (for example a webhook to the customer tool in 2027) can be added in one place.
 */

// Same rules as the browser check, but no characters that could break HTML or mail headers
const EMAIL_RE = /^[A-Za-z0-9.!#$%&*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

const MSG = {
    email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
    vehicles: 'Bitte gib die Anzahl Deiner Fahrzeuge an (Zahl ab 1).',
    price: 'Bitte bestätige den Preis, damit wir Deine Anfrage bearbeiten können.',
    privacy: 'Bitte stimme der Datenschutzerklärung zu.',
    success: 'Vielen Dank! Deine Anfrage ist bei uns eingegangen. Wir melden uns in Kürze bei Dir und richten Deinen Zugang ein.',
};

const fmt = (n) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The exact consent text shown next to the price box (same template as the page). */
export function buildPriceConsentText(priceSettings) {
    return `Ich bestätige, dass CVB-Office ${fmt(priceSettings.monthlyNet)} € netto pro Fahrzeug und Monat kostet (${fmt(priceSettings.yearlyNet)} € netto pro Fahrzeug und Jahr) und dass dieser Betrag zusätzlich zur jährlichen CVB-Mitgliedsgebühr berechnet wird.`;
}

function parseVehicleCount(v) {
    if (typeof v === 'number' && Number.isInteger(v)) return v;
    if (typeof v === 'string' && /^\s*\d{1,3}\s*$/.test(v)) return parseInt(v, 10);
    return NaN;
}

export async function createRequest(req, res) {
    const { email, vehicleCount, priceConsent, privacyConsent } = req.body || {};

    // 1. Validation (brief 6.1 / 6.5)
    const trimmedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!trimmedEmail || trimmedEmail.length > 254 || !EMAIL_RE.test(trimmedEmail)) {
        return res.status(400).json({ success: false, field: 'email', error: MSG.email });
    }
    const vCount = parseVehicleCount(vehicleCount);
    if (!Number.isInteger(vCount) || vCount < 1 || vCount > 999) {
        return res.status(400).json({ success: false, field: 'vehicleCount', error: MSG.vehicles });
    }
    if (priceConsent !== true) {
        return res.status(400).json({ success: false, field: 'priceConsent', error: MSG.price });
    }
    if (privacyConsent !== true) {
        return res.status(400).json({ success: false, field: 'privacyConsent', error: MSG.privacy });
    }
    // Valid request: now it counts towards the hourly limit (duplicates included)
    countSignUpRequest(req);

    const siteData = await fetchFullSiteData();
    const successMessage = siteData.content?.successMessage || MSG.success;

    // 2. Duplicate within 10 minutes: show success, but do not save or email again (6.3 step 6)
    if (await hasRecentRequest(trimmedEmail, 10 * 60 * 1000)) {
        return res.status(200).json({ success: true, duplicate: true, message: successMessage });
    }

    // 3. Price at the time of sign-up and the exact accepted text (proof), built on the server
    const unitMonthlyNet = Number(siteData.priceSettings?.monthlyNet ?? 8.33);
    const unitYearlyNet = Number(siteData.priceSettings?.yearlyNet ?? 100);
    const priceConsentText = buildPriceConsentText({ monthlyNet: unitMonthlyNet, yearlyNet: unitYearlyNet });

    // 4. Save
    const created = await insertSignUpRequest({
        email: trimmedEmail,
        vehicle_count: vCount,
        price_monthly_net_at_signup: unitMonthlyNet,
        price_yearly_net_at_signup: unitYearlyNet,
        price_consent: true,
        price_consent_text: priceConsentText,
        privacy_consent: true,
    });

    // 5. Alert email. If it fails the request stays saved and is marked (6.3 step 7)
    const emailRes = await sendClientAlertEmail({
        email: trimmedEmail,
        vehicleCount: vCount,
        createdAt: created.created_at,
        priceConsentText,
    }, siteData.generalSettings);
    const emailPatch = emailRes.success
        ? { email_sent: true, email_error: null }
        : { email_sent: false, email_error: String(emailRes.error || 'Unbekannter Fehler').slice(0, 500) };

    // 5b. Confirmation to the person who signed up. This is secondary: the alert
    // already reached the team, so a failure here is recorded but never turns the
    // form into an error for the visitor, who would otherwise just submit again.
    let confirmRes = { success: false, error: 'nicht versucht' };
    try {
        confirmRes = await sendSignUpConfirmationEmail({
            email: trimmedEmail,
            vehicleCount: vCount,
            createdAt: created.created_at,
            priceConsentText,
        }, siteData.generalSettings);
    } catch (err) {
        confirmRes = { success: false, error: err?.message || 'Unbekannter Fehler' };
    }
    if (!confirmRes.success) {
        const note = `Bestätigung an Anfragenden fehlgeschlagen: ${confirmRes.error || 'Unbekannter Fehler'}`;
        emailPatch.email_error = String(emailPatch.email_error ? emailPatch.email_error + ' | ' + note : note).slice(0, 500);
    }
    await updateSignUpRequest(created.id, emailPatch);

    // 6. Log without personal data
    console.log(`[Anfrage] ${created.id} gespeichert, ${vCount} Fahrzeuge, Alert ${emailRes.success ? 'gesendet' : 'NICHT gesendet'}, Bestätigung ${confirmRes.success ? 'gesendet' : 'NICHT gesendet'}`);

    return res.status(201).json({ success: true, message: successMessage });
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function getRequests(req, res) {
    const { status, search, sort, from, to } = req.query;
    const requests = await getFilteredRequests({
        status: typeof status === 'string' ? status : undefined,
        search: typeof search === 'string' ? search.slice(0, 254) : undefined,
        sort: typeof sort === 'string' ? sort : undefined,
        from: typeof from === 'string' && DATE_RE.test(from) ? from : undefined,
        to: typeof to === 'string' && DATE_RE.test(to) ? to : undefined,
    });
    res.json(requests);
}

export async function updateRequest(req, res) {
    const { id } = req.params;
    const { status, notes } = req.body || {};
    const patch = {};
    if (status !== undefined) {
        if (!REQUEST_STATUSES.includes(status)) {
            return res.status(400).json({ success: false, error: 'Ungültiger Status.' });
        }
        patch.status = status;
    }
    if (notes !== undefined) {
        if (notes !== null && typeof notes !== 'string') return res.status(400).json({ success: false, error: 'Ungültige Notiz.' });
        if (notes && notes.length > 5000) return res.status(400).json({ success: false, error: 'Die Notiz ist zu lang.' });
        patch.notes = notes;
    }
    if (Object.keys(patch).length === 0) {
        return res.status(400).json({ success: false, error: 'Keine Änderungen übermittelt.' });
    }
    const updated = await updateSignUpRequest(id, patch);
    if (!updated) {
        return res.status(404).json({ success: false, error: 'Anfrage nicht gefunden' });
    }
    console.log(`[Audit] ${new Date().toISOString()} ${req.admin.email} update request ${id}: ${Object.keys(patch).join(', ')}`);
    res.json({ success: true, data: updated });
}

export async function deleteRequest(req, res) {
    const { id } = req.params;
    const deleted = await deleteSignUpRequest(id);
    if (!deleted) {
        return res.status(404).json({ success: false, error: 'Anfrage nicht gefunden' });
    }
    console.log(`[Audit] ${new Date().toISOString()} ${req.admin.email} deleted request ${id}`);
    res.json({ success: true, message: 'Anfrage gelöscht' });
}

export async function exportCsv(req, res) {
    const csvContent = await generateCsvExport();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', `attachment; filename="CVB-Office-Anfragen_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csvContent);
}
