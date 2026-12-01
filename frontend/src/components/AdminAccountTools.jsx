'use client';
import React, { useEffect, useState, useCallback } from 'react';
import { Mail, ShieldCheck, Users, History, Trash2, RotateCcw, KeyRound, Smartphone, Copy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { showConfirmPopup } from './ConfirmDialog';

/**
 * Account tools on the admin profile tab (brief 8.2):
 * change login email, two-step login, more admin users, version history.
 * Same look as the other admin cards.
 */

const card = 'bg-white rounded-[32px] p-7 sm:p-10 border border-[#A09048]/30 shadow-xs space-y-5';
const input = 'w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-sm font-medium bg-white text-[#242E05] focus:outline-none focus:border-[#384808] focus:ring-2 focus:ring-[#384808]/15';
const label = 'block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1.5';
const primaryBtn = 'px-5 py-2.5 rounded-xl bg-[#384808] hover:bg-[#242E05] text-white font-spartan font-black text-xs uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60';
const secondaryBtn = 'px-4 py-2.5 rounded-xl border border-[#A09048]/50 text-[#384808] hover:bg-[#F4F2E6] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60';

const CardHeader = ({ icon: Icon, title, text }) => (
  <div className="pb-5 border-b border-[#A09048]/20 flex items-start gap-3">
    <span className="w-10 h-10 rounded-xl bg-[#384808] text-[#A09048] flex items-center justify-center shrink-0">
      <Icon size={18} />
    </span>
    <div>
      <h2 className="font-spartan font-black text-xl uppercase tracking-tight text-[#242E05]">{title}</h2>
      <p className="text-xs sm:text-sm text-[#585828] mt-1">{text}</p>
    </div>
  </div>
);

const Feedback = ({ fb }) => (fb ? (
  <div role={fb.type === 'error' ? 'alert' : 'status'} className={`text-xs font-semibold px-3.5 py-2 rounded-xl border ${fb.type === 'error' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
    {fb.text}
  </div>
) : null);

const fmt = (v) => {
  if (!v) return '–';
  const d = new Date(String(v).replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T'));
  return Number.isNaN(d.getTime()) ? '–' : `${d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} Uhr`;
};

// ---------------------------------------------------------------------------
// Change own login email
// ---------------------------------------------------------------------------
const ChangeEmailCard = () => {
  const { adminUser, changeAdminEmail } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fb, setFb] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className={card}>
      <CardHeader icon={Mail} title="Anmelde-E-Mail" text={`Mit dieser Adresse meldest Du Dich an. Aktuell: ${adminUser?.email || '–'}`} />
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setFb(null);
          setBusy(true);
          const res = await changeAdminEmail(email.trim(), password);
          setBusy(false);
          if (res.success) {
            setFb({ type: 'success', text: 'Gespeichert. Ab jetzt meldest Du Dich mit der neuen Adresse an.' });
            setEmail('');
            setPassword('');
          } else setFb({ type: 'error', text: res.error });
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="acc-email" className={label}>Neue E-Mail-Adresse</label>
            <input id="acc-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          </div>
          <div>
            <label htmlFor="acc-email-pw" className={label}>Aktuelles Passwort</label>
            <input id="acc-email-pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            <span className="text-[11px] text-[#585828] mt-1 block">Zur Sicherheit noch einmal Dein Passwort.</span>
          </div>
        </div>
        <Feedback fb={fb} />
        <div className="flex justify-end">
          <button type="submit" disabled={busy} className={primaryBtn}><Mail size={14} className="text-[#A09048]" /><span>E-Mail ändern</span></button>
        </div>
      </form>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Two-step login (authenticator app)
// ---------------------------------------------------------------------------
const TwoStepCard = () => {
  const { adminUser, startTwoStepSetup, enableTwoStep, disableTwoStep } = useApp();
  const active = Boolean(adminUser?.twoStep);
  const [setup, setSetup] = useState(null); // { secret, otpauthUrl }
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [fb, setFb] = useState(null);
  const [busy, setBusy] = useState(false);
  const groupedSecret = setup?.secret?.match(/.{1,4}/g)?.join(' ');

  return (
    <div className={card}>
      <CardHeader
        icon={ShieldCheck}
        title="Zwei-Schritt-Anmeldung"
        text="Zusätzlich zum Passwort fragt die Anmeldung nach einem 6-stelligen Code aus einer App auf Deinem Handy (z. B. Google Authenticator oder Microsoft Authenticator)."
      />
      <div className="text-sm font-bold flex items-center gap-2">
        Status:
        <span className={active ? 'text-emerald-800' : 'text-[#585828]'}>{active ? 'Aktiv' : 'Aus'}</span>
      </div>

      {!active && !setup && (
        <button
          type="button"
          disabled={busy}
          className={primaryBtn}
          onClick={async () => {
            setFb(null);
            setBusy(true);
            const res = await startTwoStepSetup();
            setBusy(false);
            if (res.success) setSetup({ secret: res.secret, otpauthUrl: res.otpauthUrl });
            else setFb({ type: 'error', text: res.error });
          }}
        >
          <Smartphone size={14} className="text-[#A09048]" /><span>Einrichten</span>
        </button>
      )}

      {!active && setup && (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setFb(null);
            setBusy(true);
            const res = await enableTwoStep(code.replace(/\s/g, ''));
            setBusy(false);
            if (res.success) {
              setSetup(null);
              setCode('');
              setFb({ type: 'success', text: 'Gespeichert. Ab der nächsten Anmeldung wird der Code abgefragt.' });
            } else setFb({ type: 'error', text: res.error });
          }}
        >
          <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-sm text-[#585828]">
            <li>Öffne Deine Authenticator-App und wähle „Konto hinzufügen“ bzw. „Schlüssel eingeben“.</li>
            <li>
              Auf dem Handy kannst Du auch einfach hier tippen:{' '}
              <a href={setup.otpauthUrl} className="font-bold text-[#384808] underline">In Authenticator-App öffnen</a>
            </li>
            <li>
              Oder gib diesen Schlüssel ein (Kontoname: CVB-Office):
              <div className="mt-1.5 flex items-center gap-2">
                <code className="px-3 py-2 rounded-xl bg-[#F4F2E6] border border-[#A09048]/30 font-mono text-sm tracking-wider text-[#242E05] break-all">{groupedSecret}</code>
                <button type="button" className={secondaryBtn} onClick={() => navigator.clipboard?.writeText(setup.secret)} aria-label="Schlüssel kopieren"><Copy size={14} /></button>
              </div>
            </li>
            <li>Gib zum Abschluss den 6-stelligen Code aus der App ein.</li>
          </ol>
          <div className="max-w-xs">
            <label htmlFor="tfa-code" className={label}>Code aus der App</label>
            <input id="tfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required value={code} onChange={(e) => setCode(e.target.value)} className={`${input} font-mono tracking-[0.3em]`} />
          </div>
          <Feedback fb={fb} />
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" className={secondaryBtn} onClick={() => { setSetup(null); setCode(''); }}>Abbrechen</button>
            <button type="submit" disabled={busy} className={primaryBtn}><ShieldCheck size={14} className="text-[#A09048]" /><span>Aktivieren</span></button>
          </div>
        </form>
      )}

      {active && (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const confirmed = await showConfirmPopup({
              title: 'Zwei-Schritt-Anmeldung ausschalten?',
              message: 'Danach reicht wieder das Passwort zur Anmeldung.',
              confirmText: 'Ausschalten',
              danger: true,
            });
            if (!confirmed) return;
            setFb(null);
            setBusy(true);
            const res = await disableTwoStep(password, code.replace(/\s/g, ''));
            setBusy(false);
            if (res.success) {
              setPassword('');
              setCode('');
              setFb({ type: 'success', text: 'Gespeichert. Die Zwei-Schritt-Anmeldung ist ausgeschaltet.' });
            } else setFb({ type: 'error', text: res.error });
          }}
        >
          <p className="text-xs text-[#585828]">Zum Ausschalten brauchst Du Dein Passwort und einen aktuellen Code aus der App.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tfa-off-pw" className={label}>Aktuelles Passwort</label>
              <input id="tfa-off-pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            </div>
            <div>
              <label htmlFor="tfa-off-code" className={label}>Code aus der App</label>
              <input id="tfa-off-code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required value={code} onChange={(e) => setCode(e.target.value)} className={`${input} font-mono tracking-[0.3em]`} />
            </div>
          </div>
          <Feedback fb={fb} />
          <div className="flex justify-end">
            <button type="submit" disabled={busy} className={secondaryBtn}>Ausschalten</button>
          </div>
        </form>
      )}
      {!setup && !active && <Feedback fb={fb} />}
      <p className="text-[11px] text-[#585828]">Handy verloren? Web Mavien kann die Zwei-Schritt-Anmeldung auf dem Server ausschalten.</p>
    </div>
  );
};

// ---------------------------------------------------------------------------
// More admin users
// ---------------------------------------------------------------------------
const AdminUsersCard = () => {
  const { listAdminUsers, addAdminUser, removeAdminUser } = useApp();
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fb, setFb] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => setUsers(await listAdminUsers()), [listAdminUsers]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  return (
    <div className={card}>
      <CardHeader icon={Users} title="Admin-Benutzer" text="Wer sich im Admin-Bereich anmelden darf. Jeder Benutzer hat ein eigenes Passwort." />
      <ul className="divide-y divide-[#A09048]/15 rounded-2xl border border-[#A09048]/25 overflow-hidden">
        {users.map((u) => (
          <li key={u.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#F9F8F3]">
            <div className="min-w-0">
              <div className="font-bold text-sm text-[#242E05] break-all">{u.email}{u.self && <span className="ml-2 text-[11px] font-normal text-[#585828]">(Du)</span>}</div>
              <div className="text-[11px] text-[#585828]">Letzte Anmeldung: {fmt(u.last_login)} · Zwei-Schritt: {u.two_step ? 'aktiv' : 'aus'}</div>
            </div>
            {!u.self && (
              <button
                type="button"
                className="p-2 text-stone-400 hover:text-red-600 cursor-pointer"
                aria-label={`${u.email} löschen`}
                title="Benutzer löschen"
                onClick={async () => {
                  const confirmed = await showConfirmPopup({
                    title: 'Benutzer löschen?',
                    message: `${u.email} kann sich danach nicht mehr anmelden.`,
                    confirmText: 'Löschen',
                    danger: true,
                  });
                  if (!confirmed) return;
                  const res = await removeAdminUser(u.id);
                  setFb(res.success ? { type: 'success', text: 'Gespeichert. Benutzer gelöscht.' } : { type: 'error', text: res.error });
                  load();
                }}
              >
                <Trash2 size={16} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setFb(null);
          setBusy(true);
          const res = await addAdminUser(email.trim(), password);
          setBusy(false);
          if (res.success) {
            setFb({ type: 'success', text: 'Gespeichert. Gib die Zugangsdaten bitte persönlich weiter.' });
            setEmail('');
            setPassword('');
            load();
          } else setFb({ type: 'error', text: res.error });
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="new-admin-email" className={label}>E-Mail des neuen Benutzers</label>
            <input id="new-admin-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          </div>
          <div>
            <label htmlFor="new-admin-pw" className={label}>Erstes Passwort</label>
            <input id="new-admin-pw" type="password" autoComplete="new-password" required minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            <span className="text-[11px] text-[#585828] mt-1 block">Mindestens 12 Zeichen. Der Benutzer kann es danach selbst ändern.</span>
          </div>
        </div>
        <Feedback fb={fb} />
        <div className="flex justify-end">
          <button type="submit" disabled={busy} className={primaryBtn}><KeyRound size={14} className="text-[#A09048]" /><span>Benutzer anlegen</span></button>
        </div>
      </form>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Version history (last 20 versions per part)
// ---------------------------------------------------------------------------
const PARTS = [
  { key: 'content', label: 'Texte & Bilder' },
  { key: 'priceSettings', label: 'Preise' },
  { key: 'generalSettings', label: 'Einstellungen & Links' },
  { key: 'features', label: 'Funktions-Karten' },
  { key: 'steps', label: 'Ablauf-Schritte' },
  { key: 'faqs', label: 'Häufige Fragen' },
];

const VersionHistoryCard = () => {
  const { fetchVersions, restoreVersion } = useApp();
  const [part, setPart] = useState('content');
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fb, setFb] = useState(null);
  const load = useCallback(async (key) => {
    setLoading(true);
    setVersions(await fetchVersions(key));
    setLoading(false);
  }, [fetchVersions]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(part); }, [part]);

  return (
    <div className={card}>
      <CardHeader icon={History} title="Versionsverlauf" text="Vor jedem Speichern wird der alte Stand aufbewahrt (die letzten 20 je Bereich). Mit einem Klick holst Du einen alten Stand zurück." />
      <div className="max-w-xs">
        <label htmlFor="ver-part" className={label}>Bereich</label>
        <select id="ver-part" value={part} onChange={(e) => { setFb(null); setPart(e.target.value); }} className={`${input} font-bold`}>
          {PARTS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
      </div>
      <Feedback fb={fb} />
      {loading ? (
        <p className="text-xs text-[#585828]">Wird geladen …</p>
      ) : versions.length === 0 ? (
        <p className="text-xs text-[#585828]">Für diesen Bereich gibt es noch keine älteren Versionen.</p>
      ) : (
        <ul className="divide-y divide-[#A09048]/15 rounded-2xl border border-[#A09048]/25 overflow-hidden">
          {versions.map((v, i) => (
            <li key={v.id ?? i} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#F9F8F3]">
              <div className="text-xs text-[#242E05]">
                <div className="font-bold">Stand vor dem Speichern am {fmt(v.timestamp)}</div>
                <div className="text-[11px] text-[#585828]">gespeichert von {v.saved_by || 'Admin'}</div>
              </div>
              <button
                type="button"
                className={secondaryBtn}
                onClick={async () => {
                  const confirmed = await showConfirmPopup({
                    title: 'Diesen Stand wiederherstellen?',
                    message: 'Er ist danach sofort live. Der aktuelle Stand bleibt im Verlauf erhalten.',
                    confirmText: 'Wiederherstellen',
                  });
                  if (!confirmed) return;
                  const res = await restoreVersion(part, v.id);
                  setFb(res.success ? { type: 'success', text: 'Gespeichert. Der alte Stand ist wiederhergestellt und live.' } : { type: 'error', text: res.error });
                  load(part);
                }}
              >
                <RotateCcw size={14} /><span>Wiederherstellen</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const AdminAccountTools = () => (
  <>
    <ChangeEmailCard />
    <TwoStepCard />
    <AdminUsersCard />
    <VersionHistoryCard />
  </>
);

export default AdminAccountTools;
