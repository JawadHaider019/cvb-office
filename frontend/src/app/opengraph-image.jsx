import { ImageResponse } from 'next/og';
import { readFile } from 'fs/promises';
import path from 'path';

// Share image for Facebook, LinkedIn, WhatsApp etc. (brief 5.1: about 1200 × 630, from the CVB-Office icon)
export const runtime = 'nodejs';
export const alt = 'CVB-Office – Dein digitales Vermiet-Office. Ein Angebot des Caravan-Vermieter-Bund.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpengraphImage() {
    const icon = await readFile(path.join(process.cwd(), 'public/images/cvb_office_logo.png'));
    const iconSrc = `data:image/png;base64,${icon.toString('base64')}`;
    return new ImageResponse((<div style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            background: '#384808',
            padding: '0 90px',
            gap: 70,
            borderBottom: '18px solid #A09048',
        }}>
        <img src={iconSrc} width={340} height={340} style={{ borderRadius: 48, background: '#FFFFFF' }} alt=""/>
        <div style={{ display: 'flex', flexDirection: 'column', color: '#FFFFFF' }}>
          <div style={{ fontSize: 88, fontWeight: 800, letterSpacing: -2 }}>CVB-Office</div>
          <div style={{ fontSize: 40, marginTop: 12, color: '#F4F2E6' }}>Dein digitales Vermiet-Office</div>
          <div style={{ fontSize: 28, marginTop: 36, color: '#D9CF9F' }}>Ein Angebot des Caravan-Vermieter-Bund</div>
        </div>
      </div>), size);
}
