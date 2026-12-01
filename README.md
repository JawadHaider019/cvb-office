# CVB-Office — Landing Page & Management Platform

[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue?style=flat-square&logo=react)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS%20v4-38bdf8?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)
[![Three.js](https://img.shields.io/badge/3D-Three.js-black?style=flat-square&logo=three.js)](https://threejs.org/)
[![Node.js](https://img.shields.io/badge/Backend-Node.js%20Express-green?style=flat-square&logo=node.js)](https://expressjs.com/)
[![License](https://img.shields.io/badge/License-Proprietary-darkolivegreen?style=flat-square)](#)

> Offizielle Landing Page und Lead-Management-Plattform für **CVB-Office** des **Caravan-Vermieter-Bund (CVB)**.  
> Entwickelt nach den Vorgaben der Spezifikation *„CVB-Office Landing Page: Project brief and full scope for the developer“ (Web Mavien)*.

---

## 📋 Inhaltsverzeichnis

1. [Projektüberblick & Architektur](#-projektüberblick--architektur)
2. [Design-System & Markenidentität](#-design-system--markenidentität)
3. [Die 13 Sektionen der Landing Page (Teil 00 – 12)](#-die-13-sektionen-der-landing-page)
4. [Admin-Center (CMS & CRM)](#-admin-center-cms--crm)
5. [Backend & REST-API](#-backend--rest-api)
6. [Sicherheit, Spam-Schutz & DSGVO](#-sicherheit-spam-schutz--dsgvo)
7. [Installation & Schnellstart](#-installation--schnellstart)
8. [Umgebungsvariablen (.env)](#-umgebungsvariablen-env)
9. [Betrieb (Produktion)](#-betrieb-produktion)
10. [Verfügbare Skripte & Befehle](#-verfügbare-skripte--befehle)
11. [Dokumentation](#-dokumentation)

---

## 🏗 Projektüberblick & Architektur

Das Projekt ist in zwei saubere Bereiche unterteilt:

```
cvb-office/
├── frontend/                  # Next.js 15 + React 19 + Tailwind CSS v4 + Three.js
│   ├── public/                # Statische Assets, SVG-Icons, Favicon, robots.txt, sitemap.xml
│   │   ├── images/            # Lokale Bilddateien (Hero, Bausteine, Detlef Scheer)
│   │   └── favicon.svg        # CVB Marken-Favicon
│   └── src/
│       ├── app/               # Next.js App Router (Layout & globale Styles)
│       ├── components/        # Modulare UI-Komponenten (Teil 00–12 + Admin-Center)
│       │   ├── AdminPanel.jsx # Volles Admin CMS & CRM mit Side-Drawers & Bild-Upload
│       │   ├── ImageUploadField.jsx  # Clientseitiger Bild-Upload & Vorschau
│       │   └── ...            # Alle Sektions-Komponenten (Hero, FAQ, Tarife, etc.)
│       ├── context/           # AppContext (State, Persistenz, Admin-Auth, Content-Sync)
│       └── data/              # Standardinhalte (defaultContent.js)
├── backend/                   # Node.js + Express REST-API
│   ├── data/                  # Datei-basierte Persistenz (db.json Fallback)
│   ├── prisma/                # Prisma ORM Schema & PostgreSQL-Migrationen
│   └── src/
│       ├── server.js          # Express REST-API, Rate-Limiting, CORS & Audit-Log
│       ├── db.js              # Datenbankadapter (Prisma mit JSON-Fallback) & CSV-Export
│       └── email.js           # Automatische E-Mail-Alarme (Nodemailer)
├── .gitignore                 # Root Git-Ignore (schützt .env, Logs, pg_cluster)
├── ADMIN_GUIDE.md             # Deutsche Bedienungsanleitung für Detlef Scheer
└── README.md                  # Diese Dokumentation
```

---

## 🎨 Design-System & Markenidentität

Das Farbschema repräsentiert die Markenidentität des **Caravan-Vermieter-Bund (CVB)**:

| Farbname | Hex-Code | Verwendung |
|---|---|---|
| **Dark Olive** | `#384808` | Primärfarbe, Headlines (H1/H2), Haupt-CTAs, Header |
| **Olive** | `#889028` | Akzente, Icons, aktive Badges, Highlights |
| **Gold** | `#A09048` | Premium-Akzente, Trennlinien, Verbandsauszeichnungen |
| **Warm Cream** | `#F4F2E6` | Weiche Sektionshintergründe, Bento-Karten |
| **Dark Olive Outline** | `#585828` | Rahmen, dezente Umrandungen, sekundärer Fließtext |
| **Pure White** | `#FFFFFF` | Kartenhintergründe, Inhaltscontainer |

* **Typografie**: Lokaler System-Font-Stack (`system-ui`, `-apple-system`, `Segoe UI`, `Roboto`, `Helvetica`, `Arial`) — **vollständig ohne externe Google CDN-Fonts** für absolute DSGVO-Konformität.
* **Tonalität**: Professionelles, partnerschaftliches „Du“ (Branchenstandard unter Caravan- und Wohnmobilvermietern).

---

## 📑 Die 13 Sektionen der Landing Page

| Sektion | Komponente | Beschreibung |
|---|---|---|
| **Teil 00** | `Header.jsx` | Sticky Navigation, CVB-Logo, Schnellnavigation & Direkt-CTA |
| **Teil 01** | `Hero.jsx` | H1-Hero, Vertrauenszeile, interaktiver Schnellrechner & 3D-Flotte |
| **Teil 02** | `ProblemSolution.jsx` | 4 typische Vermieter-Probleme vs. 4 CVB-Office Lösungen |
| **Teil 03** | `Features.jsx` | Bento-Grid mit 8 Kernfunktionen & flexiblen Feature-Karten |
| **Teil 04** | `BuildingBlocks.jsx` | Baustein A (Vorab-Einweisung per QR-Code) & Baustein B (Cockpit) |
| **Teil 05** | `HowItWorks.jsx` | 4-Schritte-Ablauf (Anfrage → Cockpit → Vertrag → Übergabe) |
| **Teil 06** | `Audience.jsx` | Zielgruppen (Wohnmobil- & Caravan-Vermieter, 1 bis 50+ Fahrzeuge) |
| **Teil 07** | `Benefits.jsx` | Exklusive Verbandsvorteile für CVB-Mitglieder |
| **Teil 08** | `PriceTrialBox.jsx` | Tarife & Konditionen (8,33 €/Monat, 100 €/Jahr), Netto/Brutto-Rechner |
| **Teil 09** | `SignUpForm.jsx` | Anfrage- & Buchungsformular mit Anti-Spam & rechtlicher Preisbestätigung |
| **Teil 10** | `FaqAccordion.jsx` | FAQ-Akkordeon mit 8+ Fragen, Kategorienfilter & Suchfeld |
| **Teil 11** | `AboutCvb.jsx` | Verbandsbotschaft von Gründer Detlef Scheer (1.000+ betreute Fahrzeuge) |
| **Teil 12** | `Footer.jsx` | Impressum, Datenschutz-Modals, Technologiepartner Smarlps & Admin-Login |

---

## ⚙️ Admin-Center (CMS & CRM)

Erreichbar unter `/admin` oder über das Schloss-Symbol im Footer:

- **Eigener Side-Drawer für jede Sektion (Teil 00 bis 12)**:
  - Jeder Text, jede Zeile und jede Überschrift ist direkt editierbar.
  - **Integrierter Bild-Upload**: Lokaler Dateiupload mit automatischer WebP/Base64-Verarbeitung und Alt-Text-Pflege (keine manuellen Bild-URLs mehr erforderlich).
  - Getrennte Verwaltung für Zielgruppen (Teil 6) und Vorteile (Teil 7).
- **CRM & Lead-Management**:
  - Übersicht aller Buchungsanfragen mit Status-Pipeline (`neu`, `in_bearbeitung`, `erledigt`).
  - Automatische Trennung von Ansprechpartner, Telefonnummer und internen Notizen.
  - **1-Klick-Aktionen**: E-Mail kopieren, Anrufen (`tel:`), E-Mail schreiben (`mailto:`).
  - **Excel/CSV-Export**: Semikolongetrennte Datei mit UTF-8 Byte Order Mark (`\uFEFF`) für perfekte Umlaute und Formatierung in Microsoft Excel.
- **Tarif- & Preissteuerung**:
  - Zentrale Pflege von Monats- und Jahresbeiträgen mit automatischer Synchronisation zu allen Rechnern und Buchungsformularen.
- **Sicherheit & Komfort**:
  - Eigenes Passwort über das Profil änderbar.
  - Brute-Force-Sperre nach 5 Fehlversuchen.
  - Live-Rückgängig-Funktion (*„Letzte Änderung rückgängig machen“*).
  - Unsaved-Changes-Warnung beim Schließen von Drawers.
  - Schnell-Rückkehr zur öffentlichen Website über den schwebenden Zurück-Button.

---

## 🔌 Backend & REST-API

Das Express-Backend (`backend/src/server.js`) läuft standardmäßig auf `127.0.0.1:5000`. Besucher erreichen es nie direkt: Der Browser ruft `/api/...` auf cvb-office.de auf, Next.js leitet intern weiter (`BACKEND_INTERNAL_URL`).

**Admin**-Endpunkte brauchen das Sitzungs-Cookie aus `/api/auth/login`. Jede ändernde Admin-Anfrage (POST/PUT/PATCH/DELETE) muss zusätzlich den Header `X-CVB-Admin: 1` senden (CSRF-Schutz).

| Methode | Endpunkt | Zugriff | Funktion |
|---|---|---|---|
| `GET` | `/api/health` | öffentlich | Statusprüfung |
| `GET` | `/api/content` | öffentlich | Texte, Preise, Einstellungen, Listen (Alarm-E-Mail und Absendername nur für Admins) |
| `GET` | `/api/settings`, `/api/prices` | öffentlich | Teilmengen davon |
| `POST` | `/api/requests` | öffentlich | Anmeldeformular (Prüfung, Honeypot, 3-Sekunden-Prüfung, 5/Stunde, 10-Minuten-Duplikatprüfung) |
| `PUT` | `/api/content` | Admin | Inhalte, Preise, Einstellungen oder Listen speichern (geprüft; Vorversion und Protokoll werden gespeichert) |
| `GET` | `/api/versions/:key` | Admin | Letzte 20 Versionen eines Teils (`content`, `priceSettings`, `generalSettings`, `features`, `steps`, `faqs`) |
| `POST` | `/api/versions/restore/:key` | Admin | Version wiederherstellen (`{ "versionId": "..." }`) |
| `GET` | `/api/requests` | Admin | Anfragen; Filter `status`, `search`, `from`/`to` (JJJJ-MM-TT), `sort=asc` |
| `PATCH` | `/api/requests/:id` | Admin | Status (`neu`, `in_bearbeitung`, `erledigt`) und interne Notiz |
| `DELETE` | `/api/requests/:id` | Admin | Anfrage vollständig löschen (Recht auf Löschung) |
| `GET` | `/api/requests/export` | Admin | CSV für deutsches Excel (BOM, Semikolon) |
| `POST` | `/api/admin/media` | Admin | Bild-Upload (`{ dataUrl, fileName, alt }`, max. 10 MB, JPG/PNG/WebP/GIF/SVG) |
| `GET` | `/api/media/:file` | öffentlich | Hochgeladene Bilder |
| `POST` | `/api/auth/login` · `/logout` | öffentlich | Anmeldung mit E-Mail + Passwort; 15 Min. Sperre nach 5 Fehlversuchen (pro Besucher und pro Konto) |
| `GET` | `/api/auth/me` | öffentlich | Aktuelle Admin-Sitzung |
| `POST` | `/api/auth/forgot-password` | öffentlich | Schickt einen Link zum Zurücksetzen (1 Stunde gültig) |
| `POST` | `/api/auth/reset-password` | öffentlich | Neues Passwort mit dem Link-Token setzen |
| `POST` | `/api/auth/change-password` · `/change-email` | Admin | Konto-Einstellungen |
| `POST` | `/api/auth/login/verify` | öffentlich | Zweiter Schritt der Anmeldung: 6-stelliger Code (`{ pendingToken, code, email }`) |
| `POST` | `/api/auth/2fa/setup` · `/enable` · `/disable` | Admin | Zwei-Schritt-Anmeldung (TOTP, RFC 6238) einrichten / aktivieren / ausschalten |
| `GET` · `POST` · `DELETE` | `/api/admin/users` (`/:id`) | Admin | Weitere Admin-Benutzer anzeigen, anlegen, löschen (sich selbst nicht) |

Die Formularverarbeitung liegt in einem Modul (`controllers/requests.controller.js` → `createRequest`). Eine spätere Anbindung an das Kundentool (2027, z. B. per Webhook) kommt an genau diese Stelle.

---

## 🛡️ Sicherheit, Spam-Schutz & DSGVO

1. **Admin-Anmeldung**: Benutzer mit bcrypt-Hash (min. 12 Zeichen). Es gibt keine Standard- oder eingebauten Passwörter. Die Sitzung ist ein HttpOnly-Cookie mit `SameSite=Strict` (in Produktion `Secure`) und endet nach 8 Stunden ohne Aktivität. Eine Passwortänderung beendet alle anderen Sitzungen.
2. **CSRF**: `SameSite=Strict` plus Pflicht-Header `X-CVB-Admin` bei jeder Admin-Änderung.
3. **Anmeldeformular**: Honeypot, mindestens 3 Sekunden (fehlender Zeitwert wird ebenfalls abgelehnt), max. 5 Anfragen pro Stunde und Besucher, 10-Minuten-Duplikatprüfung. Der bestätigte Preistext wird **auf dem Server** aus dem aktuellen Preis erzeugt und kann daher nicht gefälscht werden.
4. **Eingabeprüfung**: Strenge E-Mail- und Zahlenprüfung, erlaubte Statuswerte, keine `javascript:`-Links, HTML in E-Mails maskiert, CSV gegen Formel-Injection geschützt.
5. **Uploads**: Dateityp anhand des echten Inhalts geprüft, max. 10 MB, zufällige Dateinamen, SVGs mit Skripten abgelehnt, Auslieferung mit Sandbox-CSP.
6. **Header**: CSP, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, HSTS (Produktion), kein `X-Powered-By`. CORS ist geschlossen, solange `CORS_ORIGINS` nicht gesetzt ist.
7. **DSGVO**: Schriften werden über `next/font` selbst gehostet (zur Laufzeit keine Google-Server), keine Tracker, keine Cookies für Besucher. IP-Adressen nur als kurzlebiger, gesalzener Hash im Arbeitsspeicher. `backend/data/` und `backend/uploads/` sind im `.gitignore`.

---

## 🚀 Installation & Schnellstart

### Voraussetzungen
- Node.js 20+
- Optional: PostgreSQL (ohne Datenbank speichert das Backend alles in `backend/data/db.json`)

### 1. Abhängigkeiten installieren

```bash
cd frontend && npm install
cd ../backend && npm install
```

### 2. Ersten Admin anlegen

Entweder `ADMIN_EMAIL` und `ADMIN_PASSWORD` (min. 12 Zeichen) in `backend/.env` setzen (der Admin wird beim ersten Start angelegt) oder:

```bash
cd backend
npm run admin:create -- detlef@caravan-vermieter-bund.de "ein-langes-sicheres-Passwort"
```

Derselbe Befehl setzt für einen bestehenden Admin ein neues Passwort (Notfallzugang).

### 3. Entwicklungsserver starten

```bash
# Terminal 1: Backend (Port 5000)
cd backend && npm run dev

# Terminal 2: Frontend (Port 3000)
cd frontend && npm run dev
```

- **Landing Page**: `http://localhost:3000`
- **Admin**: `http://localhost:3000/admin` (auf der öffentlichen Seite nicht verlinkt)

---

## 🔑 Umgebungsvariablen (.env)

> `.env`-Dateien sind im `.gitignore`. Niemals Zugangsdaten committen.

`backend/.env`:

```env
NODE_ENV=production
PORT=5000
HOST=127.0.0.1                     # nur lokal lauschen; Next.js leitet /api weiter
PUBLIC_URL=https://cvb-office.de   # für Links in E-Mails

# Datenbank (optional; ohne: backend/data/db.json)
DATABASE_URL=postgresql://user:pass@localhost:5432/cvb_office

# Sitzungen: langer Zufallswert (min. 32 Zeichen), z. B. `openssl rand -hex 32`
SESSION_SECRET=

# Erster Admin (wird nur verwendet, solange noch kein Admin existiert)
ADMIN_EMAIL=
ADMIN_PASSWORD=

# E-Mail-Dienst: Resend (empfohlen) oder authentifizierter SMTP-Dienst
RESEND_API_KEY=                      # von https://resend.com/api-keys
RESEND_FROM=CVB-Office <Antwort@caravan-vermieter-bund.de>

# Alternative: SMTP-Dienst
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=no-reply@cvb-office.de
ALERT_EMAIL=info@caravan-vermieter-bund.de   # Ersatz, falls im Admin keine Alarm-E-Mail gesetzt ist

# Proxy / Netzwerk
TRUST_PROXY=loopback          # Standard, siehe "Betrieb"
CORS_ORIGINS=                 # nur nötig, wenn die API von einer anderen Domain aufgerufen wird
UPLOAD_DIR=                   # Standard: backend/uploads
COOKIE_SECURE=                # Standard: in Produktion true
```

`frontend/.env` (optional):

```env
BACKEND_INTERNAL_URL=http://127.0.0.1:5000   # wo Next.js das Backend findet (Build und Laufzeit)
```

Ohne SMTP werden E-Mails in der Entwicklung nur in der Konsole ausgegeben. In Produktion ohne SMTP wird die Anfrage gespeichert und als „E-Mail nicht gesendet“ markiert.

---

## 🖥 Betrieb (Produktion)

- **Genau ein Backend-Prozess.** Rate-Limits, Login-Sperre und Reset-Links liegen im Arbeitsspeicher. Daher genau eine Backend-Instanz betreiben (z. B. mit systemd oder pm2).
- **Reverse-Proxy mit HTTPS vor Next.js** (nginx oder Caddy). Er muss die echte Besucher-IP setzen, denn Next.js reicht `X-Forwarded-For` unverändert weiter und ergänzt die IP nicht selbst:
  - nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` (oder `$remote_addr`)
  - Caddy: `reverse_proxy` macht das standardmäßig.
  **Pflicht, nicht optional.** Ohne einen solchen Proxy sieht das Backend jeden Besucher als `127.0.0.1`: alle Besucher teilen sich dann **ein** Formular-Limit (5 Anfragen pro Stunde für die ganze Seite) und eine Login-Sperre, und ein Besucher kann mit einem gefälschten `X-Forwarded-For`-Header das Limit umgehen. Das Backend schreibt in diesem Fall beim ersten betroffenen Aufruf die Warnung „Keine Besucher-IP erkannt“ ins Log.
  - Läuft das Frontend auf Vercel statt hinter nginx/Caddy (siehe `vercel.json`), kommen die Aufrufe von Vercel-Servern. Dann `TRUST_PROXY` passend setzen und das Backend nur für Vercel erreichbar machen, sonst gilt dasselbe Problem.
- **www-Weiterleitung**: `www.cvb-office.de` → `https://cvb-office.de` (permanent) ist in `next.config.mjs` eingebaut. HTTPS-Zwang zusätzlich im Proxy einrichten.
- **Backups (täglich, 7 Tage aufbewahren)**: PostgreSQL-Datenbank (bzw. `backend/data/`) und `backend/uploads/`. Einmal eine Wiederherstellung testen.
- **Hosting**: Das Backend braucht eine dauerhafte Festplatte für `uploads/` und `data/` (Dateimodus; in beiden Modi außerdem `data/revoked_sessions.json` für abgemeldete Sitzungen). Serverless-Hosting wie Vercel ist für das Backend nicht geeignet.

---

## 📦 Verfügbare Skripte & Befehle

### Frontend (`frontend/`)
- `npm run dev` – Next.js-Entwicklungsserver auf Port 3000
- `npm run build` – Produktions-Build
- `npm run start` – Produktionsserver auf Port 3000

### Backend (`backend/`)
- `npm run dev` – Express im Watch-Modus
- `npm run start` – Express für die Produktion
- `npm run admin:create -- <email> <passwort>` – Admin anlegen oder neues Passwort setzen
- `npm run admin:create -- <email> --disable-2fa` – Zwei-Schritt-Anmeldung ausschalten (Handy verloren)
- `npm run content:remove-claims` – zeigt unbestätigte Werbeaussagen in bereits gespeicherten Inhalten; mit `-- --apply` werden sie entfernt (vorheriger Stand bleibt in der Versionshistorie)
- `npm run prisma:generate` / `npm run prisma:push` – Prisma-Client erzeugen / Schema mit PostgreSQL abgleichen
- `npm run seed` – leere PostgreSQL-Datenbank mit Standardwerten füllen


## 📖 Dokumentation

- [ADMIN_GUIDE.md](./ADMIN_GUIDE.md) — Ausführliches deutsches Benutzerhandbuch für den Administrator (Detlef Scheer) mit Schritt-für-Schritt-Anleitungen zur Inhalts- und Leadpflege.

---

**© 2026 Caravan-Vermieter-Bund (CVB)** · Technologiepartner: *Smarlps*
