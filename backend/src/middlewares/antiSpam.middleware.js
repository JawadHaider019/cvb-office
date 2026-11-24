/**
 * Spam protection for the sign-up form (brief 6.1 / 6.3 step 5).
 * - Honeypot: if the hidden field is filled, answer "success" but do nothing.
 * - Time check: the page sends the time the form was opened. Missing, invalid or
 *   under 3 seconds is rejected.
 */
export function antiSpamCheck(req, res, next) {
    const { honeypot, formOpenedAt } = req.body || {};
    if (honeypot && typeof honeypot === 'string' && honeypot.trim() !== '') {
        return res.status(200).json({ success: true, message: 'Anfrage übermittelt' });
    }
    const opened = Number(formOpenedAt);
    const age = Date.now() - opened;
    if (formOpenedAt === undefined || formOpenedAt === null || !Number.isFinite(opened) || age < 3000 || age > 7 * 24 * 60 * 60 * 1000) {
        return res.status(400).json({
            success: false,
            error: 'Sicherheitsprüfung: Das Formular wurde zu schnell abgesendet. Bitte versuche es erneut.',
        });
    }
    next();
}
