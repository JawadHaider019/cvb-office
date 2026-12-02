import crypto from 'crypto';
import { prisma, isConnectedToPostgres, getDb, saveDb } from '../config/db.js';
import { fetchFullSiteData } from './content.service.js';

export const REQUEST_STATUSES = ['neu', 'in_bearbeitung', 'erledigt'];
const STATUS_LABEL = { neu: 'Neu', in_bearbeitung: 'In Bearbeitung', erledigt: 'Erledigt' };

const toPlain = (r) => ({
    ...r,
    created_at: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
    price_consent_at: r.price_consent_at instanceof Date ? r.price_consent_at.toISOString() : r.price_consent_at,
    privacy_consent_at: r.privacy_consent_at instanceof Date ? r.privacy_consent_at.toISOString() : r.privacy_consent_at,
});

export async function insertSignUpRequest(data) {
    const now = new Date();
    let created = {
        id: crypto.randomUUID(),
        created_at: now.toISOString(),
        email: data.email.toLowerCase().trim(),
        vehicle_count: data.vehicle_count,
        price_monthly_net_at_signup: data.price_monthly_net_at_signup,
        price_yearly_net_at_signup: data.price_yearly_net_at_signup,
        price_consent: data.price_consent,
        price_consent_text: data.price_consent_text,
        price_consent_at: now.toISOString(),
        privacy_consent: data.privacy_consent,
        privacy_consent_at: now.toISOString(),
        status: 'neu',
        notes: null,
        email_sent: false,
        email_error: null,
    };
    if (isConnectedToPostgres) {
        const pRecord = await prisma.signUpRequest.create({
            data: {
                id: created.id,
                created_at: now,
                email: created.email,
                vehicle_count: created.vehicle_count,
                price_monthly_net_at_signup: created.price_monthly_net_at_signup,
                price_yearly_net_at_signup: created.price_yearly_net_at_signup,
                price_consent: created.price_consent,
                price_consent_text: created.price_consent_text,
                price_consent_at: now,
                privacy_consent: created.privacy_consent,
                privacy_consent_at: now,
                status: 'neu',
            },
        });
        created = toPlain(pRecord);
    }
    const db = getDb();
    db.requests = [created, ...(db.requests || [])];
    saveDb(db);
    return created;
}

export async function updateSignUpRequest(id, patch) {
    let result = null;
    if (isConnectedToPostgres) {
        try {
            result = toPlain(await prisma.signUpRequest.update({ where: { id }, data: patch }));
        }
        catch (e) {
            if (e?.code !== 'P2025') console.error('Failed to update request in PostgreSQL:', e);
        }
    }
    const db = getDb();
    const idx = (db.requests || []).findIndex((r) => r.id === id);
    if (idx !== -1) {
        db.requests[idx] = { ...db.requests[idx], ...patch };
        saveDb(db);
        if (!result) result = db.requests[idx];
    }
    return result;
}

/** Deletes a request completely (right to erasure). */
export async function deleteSignUpRequest(id) {
    let deleted = false;
    if (isConnectedToPostgres) {
        try {
            await prisma.signUpRequest.delete({ where: { id } });
            deleted = true;
        }
        catch (e) {
            if (e?.code !== 'P2025') console.error('Failed to delete request from PostgreSQL:', e);
        }
    }
    const db = getDb();
    const before = (db.requests || []).length;
    db.requests = (db.requests || []).filter((r) => r.id !== id);
    if (db.requests.length < before) {
        saveDb(db);
        deleted = true;
    }
    return deleted;
}

export async function hasRecentRequest(email, windowMs) {
    const since = new Date(Date.now() - windowMs);
    if (isConnectedToPostgres) {
        try {
            const found = await prisma.signUpRequest.findFirst({ where: { email, created_at: { gt: since } }, select: { id: true } });
            return Boolean(found);
        }
        catch (e) {
            console.error('Duplicate check failed in PostgreSQL:', e);
        }
    }
    return (getDb().requests || []).some((r) => r.email === email && new Date(r.created_at) > since);
}

/** Start/end of a German calendar day (YYYY-MM-DD) as Date. */
function berlinDayBoundary(day, endOfDay) {
    const [y, m, d] = day.split('-').map(Number);
    // Germany is UTC+1 or UTC+2; find the offset for that date
    const probe = new Date(Date.UTC(y, m - 1, d, 12));
    const berlinHour = Number(probe.toLocaleString('en-US', { timeZone: 'Europe/Berlin', hour: '2-digit', hour12: false }));
    const offsetH = berlinHour - 12;
    const base = Date.UTC(y, m - 1, d, 0, 0, 0) - offsetH * 3600 * 1000;
    return new Date(endOfDay ? base + 24 * 3600 * 1000 - 1 : base);
}

export async function getFilteredRequests(options) {
    const siteData = await fetchFullSiteData({ includeRequests: true });
    let list = [...(siteData.requests || [])];
    if (options.status && options.status !== 'all') {
        list = list.filter((r) => r.status === options.status);
    }
    if (options.search && options.search.trim() !== '') {
        const term = options.search.trim().toLowerCase();
        list = list.filter((r) => r.email.toLowerCase().includes(term) ||
            (r.notes && r.notes.toLowerCase().includes(term)));
    }
    if (options.from) {
        const from = berlinDayBoundary(options.from, false);
        list = list.filter((r) => new Date(r.created_at) >= from);
    }
    if (options.to) {
        const to = berlinDayBoundary(options.to, true);
        list = list.filter((r) => new Date(r.created_at) <= to);
    }
    const dir = options.sort === 'asc' ? 1 : -1;
    list.sort((a, b) => dir * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()));
    return list;
}

/** CSV cell: quoted, and protected against spreadsheet formula injection. */
function cell(value) {
    let s = String(value ?? '');
    // Notes and consent texts can run over several lines. A raw newline inside a
    // quoted field makes Excel begin a new row, silently splitting one request
    // across several broken lines, so collapse them to spaces first.
    s = s.replace(/\r\n|\r|\n/g, ' ').trim();
    if (/^[=+\-@\t]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
}

const fmtDate = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('de-DE', { timeZone: 'Europe/Berlin' });
};
const euro = (n) => `${Number(n || 0).toFixed(2).replace('.', ',')} €`;

/** Semicolon separated with BOM, opens correctly in German Excel (brief 8.2). */
export async function generateCsvExport() {
    const list = await getFilteredRequests({});
    const headers = ['ID', 'Datum', 'E-Mail', 'Fahrzeuge', 'Status', 'Preis pro Fahrzeug/Monat netto', 'Preis pro Fahrzeug/Jahr netto', 'Bestätigter Preistext', 'Preis bestätigt am', 'Datenschutz bestätigt am', 'E-Mail versendet', 'E-Mail-Fehler', 'Notizen'];
    const rows = list.map((r) => [
        cell(r.id),
        cell(fmtDate(r.created_at)),
        cell(r.email),
        cell(r.vehicle_count),
        cell(STATUS_LABEL[r.status] || r.status),
        cell(euro(r.price_monthly_net_at_signup)),
        cell(euro(r.price_yearly_net_at_signup)),
        cell(r.price_consent_text),
        cell(fmtDate(r.price_consent_at)),
        cell(fmtDate(r.privacy_consent_at)),
        cell(r.email_sent ? 'Ja' : 'Nein (E-Mail nicht gesendet)'),
        cell(r.email_error),
        cell(r.notes),
    ].join(';'));
    return '﻿' + [headers.map(cell).join(';'), ...rows].join('\r\n');
}
