import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: 180, height: 180, background: 'linear-gradient(135deg, #0047FF, #002EB8)', borderRadius: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: 'white', fontSize: 110, fontWeight: 'bold', fontFamily: 'sans-serif' }}>B</div>
    </div>,
    { ...size }
  );
}
