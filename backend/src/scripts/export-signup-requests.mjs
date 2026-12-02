/**
 * Export every CVB-Office sign-up request to CSV.
 *
 * Run this where the LIVE database is reachable, in this backend's folder:
 *
 *   node src/scripts/export-signup-requests.mjs
 *   node src/scripts/export-signup-requests.mjs /tmp/cvb-office-anfragen.csv
 *
 * UTF-8 with BOM, semicolon-separated, so a German Excel opens it correctly.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const COLUMNS = [
  ['Anfrage-ID', (r) => r.id],
  ['Eingegangen am', (r) => formatDate(r.created_at)],
  ['Status', (r) => r.status],
  ['Name', (r) => r.contact_name],
  ['E-Mail', (r) => r.email],
  ['Telefon', (r) => r.phone],
  ['Anzahl Fahrzeuge', (r) => r.vehicle_count],
  ['Preis monatlich netto (EUR)', (r) => r.price_monthly_net_at_signup],
  ['Preis jährlich netto (EUR)', (r) => r.price_yearly_net_at_signup],
  ['Preis bestätigt', (r) => (r.price_consent ? 'ja' : 'nein')],
  ['Preis bestätigt am', (r) => formatDate(r.price_consent_at)],
  ['Preis-Bestätigungstext', (r) => r.price_consent_text],
  ['Datenschutz bestätigt', (r) => (r.privacy_consent ? 'ja' : 'nein')],
  ['Datenschutz bestätigt am', (r) => formatDate(r.privacy_consent_at)],
  ['E-Mail versendet', (r) => (r.email_sent ? 'ja' : 'NEIN')],
  ['E-Mail-Fehler', (r) => r.email_error],
  ['Interne Notizen', (r) => r.notes],
];

function formatDate(value) {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toISOString().replace('T', ' ').slice(0, 16);
}

function csvCell(value) {
  if (value === null || value === undefined) return '';
  let s =
    typeof value === 'number' && Number.isFinite(value)
      ? String(value).replace('.', ',')
      : String(value);
  s = s.replace(/\r\n|\r|\n/g, ' ').trim();
  // Neutralise spreadsheet formulas, but leave phone numbers alone.
  if (/^=/.test(s) || (/^[+\-@]/.test(s) && /[(|!]/.test(s))) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

async function main() {
  const prisma = new PrismaClient();
  let rows;
  try {
    rows = await prisma.signUpRequest.findMany({ orderBy: { created_at: 'asc' } });
  } finally {
    await prisma.$disconnect();
  }

  const lines = [COLUMNS.map(([h]) => csvCell(h)).join(';')];
  for (const row of rows) {
    lines.push(COLUMNS.map(([, read]) => csvCell(read(row))).join(';'));
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const target = process.argv[2] || `cvb-office-requests-export-${stamp}.csv`;
  fs.writeFileSync(target, '﻿' + lines.join('\r\n') + '\r\n', 'utf8');

  console.log(`${rows.length} Anfragen exportiert -> ${path.resolve(target)}`);
  if (rows.length > 0) {
    console.log(
      `Zeitraum: ${formatDate(rows[0].created_at)} bis ${formatDate(rows[rows.length - 1].created_at)}`
    );
  }
  console.log(`Davon ohne bestätigten E-Mail-Versand: ${rows.filter((r) => !r.email_sent).length}`);
}

main().catch((err) => {
  console.error('Export fehlgeschlagen:', err.message);
  process.exit(1);
});
