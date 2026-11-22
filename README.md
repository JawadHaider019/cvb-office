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
9. [Verfügbare Skripte & Befehle](#-verfügbare-skripte--befehle)
10. [Dokumentation](#-dokumentation)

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
│       │   ├── FleetVisualizer3D.jsx # Interaktiver 3D-Flotten-Visualizer (Three.js)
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

Das Express-Backend (`backend/src/server.js`) läuft standardmäßig auf Port `5000`:

| Methode | Endpunkt | Funktion |
|---|---|---|
| `GET` | `/api/health` | Server-Statusprüfung |
| `GET` | `/api/content` | Abruf aller Webseitentexte, Preise, Feature-Karten & FAQs |
| `PUT` | `/api/content` | Aktualisierung von Inhalten mit Revisionshistorie & Backup |
| `POST` | `/api/requests` | Eingang neuer Buchungsanfragen mit Validierung & Spam-Schutz |
| `GET` | `/api/requests` | Liste aller Anfragen (Admin) |
| `PATCH` | `/api/requests/:id` | Status-Update & Bearbeitung interner Notizen |
| `DELETE` | `/api/requests/:id` | DSGVO-konforme Löschung einer Anfrage |
| `GET` | `/api/requests/export` | CSV-Export für deutsches Excel (`\uFEFF`, Semikolon-getrennt) |
| `POST` | `/api/auth/login` | Admin-Authentifizierung mit Rate-Limiting |
| `GET` | `/api/versions/:key` | Revisions- und Versionshistorie von Inhalten |

---

## 🛡️ Sicherheit, Spam-Schutz & DSGVO

1. **Honeypot-Feld (`company_nickname`)**: Verstecktes Eingabefeld. Füllen Bots dieses Feld aus, wird die Anfrage lautlos abgewiesen.
2. **Mindestzeitprüfung (Time-Lock)**: Formularübermittlungen unter 3 Sekunden werden als Bot-Aktivität blockiert.
3. **IP Rate-Limiting**: Max. 5 Anfragen pro IP-Adresse und Stunde.
4. **Duplikatskontrolle**: Wiederholtes Absenden derselben E-Mail innerhalb von 10 Minuten wird dedupliziert.
5. **Brute-Force-Schutz**: 15 Minuten Sperre nach 5 fehlerhaften Login-Versuchen im Admin-Bereich.
6. **DSGVO-Konformität**:
   - Keine externen Schriftarten (kein Google CDN).
   - Keine Tracking- oder Werbe-Cookies (kein Cookie-Banner erforderlich).
   - Vollständiges Recht auf Löschung (Art. 17 DSGVO) über die Admin-Oberfläche.

---

## 🚀 Installation & Schnellstart

### Voraussetzungen
- **Node.js**: Version 18 oder neuer (getestet mit v20 / v24)
- **npm**: Version 9 oder neuer

### 1. Repository klonen & Abhängigkeiten installieren

```bash
git clone https://github.com/JawadHaider019/cvb-office.git
cd cvb-office

# Frontend-Abhängigkeiten installieren
npm --prefix frontend install

# Backend-Abhängigkeiten installieren
npm --prefix backend install
```

### 2. Entwicklungsserver starten

In zwei separaten Terminals ausführen:

```bash
# Terminal 1: Backend starten (Port 5000)
npm --prefix backend run dev

# Terminal 2: Frontend starten (Port 3000)
npm --prefix frontend run dev
```

- **Website**: `http://localhost:3000`
- **Admin-Center**: `http://localhost:3000/admin`
- **Backend API**: `http://localhost:5000`

---

## 🔑 Umgebungsvariablen (.env)

> **Sicherheitshinweis**: Alle `.env`- und `.env.example`-Dateien sind im `.gitignore` hinterlegt und werden **nicht** ins Repository übertragen.

Erstelle bei Bedarf eine lokale `.env`-Datei im Ordner `backend/`:

```env
PORT=5000
NODE_ENV=development
ADMIN_PASSWORD=cvb-office-2026

# Optionale SMTP-Konfiguration für echte E-Mail-Alarme
SMTP_HOST=smtp.dein-provider.de
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=benachrichtigung@caravan-vermieter-bund.de
SMTP_PASS=DeinGeheimesPasswort
ALERT_EMAIL=info@caravan-vermieter-bund.de
```

*Hinweis: Sind keine SMTP-Daten konfiguriert, simuliert das System E-Mail-Benachrichtigungen formatiert und fehlerfrei in der Server-Konsole.*

---

## 📦 Verfügbare Skripte & Befehle

### Frontend (`frontend/`)
- `npm run dev` – Startet den Next.js Entwicklungsserver auf Port 3000
- `npm run build` – Erstellt den optimierten Next.js Produktions-Build
- `npm run start` – Startet den Produktionsserver auf Port 3000

### Backend (`backend/`)
- `npm run dev` – Startet den Express-Server im Watch-Modus (`node --watch src/server.js`)
- `npm run start` – Startet den Express-Server für die Produktion
- `npm run prisma:generate` – Generiert den Prisma-Client
- `npm run prisma:push` – Synchronisiert das Prisma-Schema mit einer PostgreSQL-Datenbank

---

## 📖 Dokumentation

- [ADMIN_GUIDE.md](./ADMIN_GUIDE.md) — Ausführliches deutsches Benutzerhandbuch für den Administrator (Detlef Scheer) mit Schritt-für-Schritt-Anleitungen zur Inhalts- und Leadpflege.

---

**© 2026 Caravan-Vermieter-Bund (CVB)** · Technologiepartner: *Smarlps*
