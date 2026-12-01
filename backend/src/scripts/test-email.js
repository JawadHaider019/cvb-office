import dotenv from 'dotenv';
dotenv.config();

import { sendMail } from '../services/email.service.js';

async function main() {
    const to = process.argv[2] || process.env.ALERT_EMAIL || 'info@caravan-vermieter-bund.de';
    
    console.log('--- CVB-Office E-Mail Test-Diagnose ---');
    console.log('Empfänger:', to);
    
    if (process.env.RESEND_API_KEY) {
        console.log('Modus: Resend REST API (RESEND_API_KEY vorhanden)');
        console.log('Absender:', process.env.RESEND_FROM || 'CVB-Office <Antwort@caravan-vermieter-bund.de>');
    } else if (process.env.SMTP_HOST) {
        console.log('Modus: SMTP-Server (Host: ' + process.env.SMTP_HOST + ', Port: ' + (process.env.SMTP_PORT || '587') + ')');
    } else {
        console.log('Modus: Simulation / Konsole (Kein RESEND_API_KEY und kein SMTP_HOST konfiguriert)');
    }
    
    console.log('\nSende Test-E-Mail...');
    
    const result = await sendMail({
        to,
        subject: 'CVB-Office E-Mail Test',
        text: 'Hallo! Dies ist eine erfolgreiche Test-E-Mail von CVB-Office.',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 500px; padding: 20px; border: 1px solid #384808; border-radius: 12px; background: #F4F2E6; color: #384808;">
                <h2 style="color: #384808; margin-top: 0;">E-Mail-Verbindung erfolgreich!</h2>
                <p>Diese Test-E-Mail bestätigt, dass Dein E-Mail-Dienst (Resend / SMTP) in CVB-Office einwandfrei funktioniert.</p>
                <p style="font-size: 12px; color: #585828; margin-top: 20px;">Zeitstempel: ${new Date().toLocaleString('de-DE')}</p>
            </div>
        `,
        senderName: 'CVB-Office Test',
    });
    
    if (result.success) {
        console.log('\n✓ E-Mail erfolgreich gesendet / simuliert!');
        if (result.id) console.log('  Resend Nachricht-ID:', result.id);
        if (result.simulated) console.log('  (Hinweis: War eine lokale Simulation, da noch kein API-Key oder SMTP hinterlegt ist)');
    } else {
        console.error('\n✗ Fehler beim Senden:', result.error);
    }
}

main().catch(err => {
    console.error('Unerwarteter Fehler:', err);
    process.exit(1);
});
