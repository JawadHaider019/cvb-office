/**
 * Admin emergency tool (run on the server).
 *
 *   npm run admin:create -- <email> <password>     create an admin or set a new password
 *   npm run admin:create -- <email> --disable-2fa  switch off two-step login (lost phone)
 */
import dotenv from 'dotenv';
import { initDb, prisma } from '../config/db.js';
import { createUser, findUserByEmail, setPassword, validatePasswordStrength, disableTwoStep } from '../services/auth.service.js';
dotenv.config();

const args = process.argv.slice(2);
const disable2fa = args.includes('--disable-2fa');
const [email, password] = args.filter((a) => !a.startsWith('--'));

const done = async (code) => {
    await prisma.$disconnect().catch(() => { });
    process.exit(code);
};

if (!email || (!password && !disable2fa)) {
    console.error('Aufruf:\n  npm run admin:create -- <email> <passwort>\n  npm run admin:create -- <email> --disable-2fa');
    process.exit(1);
}
await initDb();
const existing = await findUserByEmail(email);

if (disable2fa) {
    if (!existing) {
        console.error(`Kein Admin-Benutzer mit ${email} gefunden.`);
        await done(1);
    }
    await disableTwoStep(existing.id);
    console.log(`Zwei-Schritt-Anmeldung für ${existing.email} ausgeschaltet.`);
    await done(0);
}

const err = validatePasswordStrength(password);
if (err) {
    console.error(err);
    await done(1);
}
if (existing) {
    await setPassword(existing.id, password);
    console.log(`Passwort für ${existing.email} wurde neu gesetzt.`);
}
else {
    await createUser(email, password);
    console.log(`Admin-Benutzer ${email.toLowerCase()} wurde angelegt.`);
}
await done(0);
