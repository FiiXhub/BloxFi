import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OGImage() {
  return new ImageResponse(
    <div style={{
      width: 1200, height: 630,
      background: 'linear-gradient(135deg, #001875 0%, #0047FF 50%, #0099FF 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'sans-serif',
    }}>
      <div style={{ color: 'white', fontSize: 72, fontWeight: 'bold', marginBottom: 16 }}>BloxFi</div>
      <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: 32, textAlign: 'center', maxWidth: 800 }}>
        Top Up Robux & Item Roblox Terpercaya di Indonesia
      </div>
      <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 24, marginTop: 24 }}>
        QRIS · DANA · OVO · ShopeePay · Virtual Account
      </div>
      <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 18, marginTop: 16 }}>bloxfi.id</div>
    </div>,
    { ...size }
  );
}
