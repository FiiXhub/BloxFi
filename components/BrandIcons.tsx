'use client';

import React from 'react';

interface RobuxIconProps {
  className?: string;
}

/**
 * Clean geometric hexagonal Robux emblem matching the official silhouette.
 */
export function RobuxIcon({ className = 'h-4 w-4' }: RobuxIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 2.25L20.45 7.125V16.875L12 21.75L3.55 16.875V7.125L12 2.25Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M12 5.3L17.8 8.65V15.35L12 18.7L6.2 15.35V8.65L12 5.3Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.4"
        strokeLinejoin="round"
      />
      <rect
        x="9.35"
        y="9.35"
        width="5.3"
        height="5.3"
        rx="0.9"
        fill="currentColor"
      />
    </svg>
  );
}

interface PaymentProviderLogoProps {
  code: string;
  name?: string;
}

/**
 * Crisp provider-specific brand marks for Indonesian payment channels (Midtrans & Tripay).
 */
export function PaymentProviderLogo({ code, name }: PaymentProviderLogoProps) {
  const key = `${code} ${name || ''}`.toUpperCase();

  // QRIS
  if (key.includes('QRIS') && !key.includes('GOPAY')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-white px-1.5"
        aria-hidden="true"
      >
        <svg viewBox="0 0 48 20" className="h-4 w-full">
          <rect x="1" y="3" width="5" height="5" rx="0.8" fill="#111827" />
          <rect x="2.5" y="4.5" width="2" height="2" fill="#FFFFFF" />
          <rect x="1" y="12" width="5" height="5" rx="0.8" fill="#111827" />
          <rect x="2.5" y="13.5" width="2" height="2" fill="#FFFFFF" />
          <rect x="8" y="3" width="3" height="3" rx="0.5" fill="#E11D48" />
          <rect x="8" y="12" width="3" height="5" rx="0.5" fill="#111827" />
          <text
            x="14"
            y="14.2"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="11.5"
            letterSpacing="0.4"
            fill="#111827"
          >
            QRIS
          </text>
        </svg>
      </div>
    );
  }

  // GoPay
  if (key.includes('GOPAY')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#BAE6FD] bg-[#F0FAFF] px-1.5"
        aria-hidden="true"
      >
        <svg viewBox="0 0 54 20" className="h-4 w-full">
          <circle cx="8" cy="10" r="6" fill="#00AED6" />
          <circle cx="8" cy="10" r="2.6" fill="#FFFFFF" />
          <text
            x="17"
            y="13.8"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="10.5"
            fill="#008BB0"
          >
            gopay
          </text>
        </svg>
      </div>
    );
  }

  // ShopeePay
  if (key.includes('SHOPEE')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#FED7AA] bg-[#FFF5F2] px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 54 22" className="h-4.5 w-full">
          <rect x="2" y="4" width="12" height="14" rx="2.5" fill="#EE4D2D" />
          <path
            d="M5.5 5.5C5.5 3.6 6.6 2.5 8 2.5C9.4 2.5 10.5 3.6 10.5 5.5"
            stroke="#EE4D2D"
            strokeWidth="1.4"
            fill="none"
          />
          <text
            x="8"
            y="14"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="8.5"
            fill="#FFFFFF"
          >
            S
          </text>
          <text
            x="17"
            y="14.2"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="9.5"
            fill="#EE4D2D"
          >
            Pay
          </text>
        </svg>
      </div>
    );
  }

  // DANA
  if (key.includes('DANA')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#BAE6FD] bg-[#118EEA] px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 48 18" className="h-3.5 w-full">
          <text
            x="24"
            y="13"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="11"
            letterSpacing="0.5"
            fill="#FFFFFF"
          >
            DANA
          </text>
        </svg>
      </div>
    );
  }

  // OVO
  if (key.includes('OVO')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#DDD6FE] bg-[#4C3494] px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 44 18" className="h-3.5 w-full">
          <text
            x="22"
            y="13.2"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="12"
            letterSpacing="0.8"
            fill="#FFFFFF"
          >
            OVO
          </text>
        </svg>
      </div>
    );
  }

  // BCA
  if (key.includes('BCA')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#BFDBFE] bg-[#F5F9FF] px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 48 20" className="h-4 w-full">
          <text
            x="24"
            y="14.2"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="13"
            letterSpacing="0.4"
            fill="#0060AF"
          >
            BCA
          </text>
        </svg>
      </div>
    );
  }

  // BRI
  if (key.includes('BRI')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#BFDBFE] bg-[#00529C] px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 48 20" className="h-4 w-full">
          <rect x="4" y="4" width="10" height="12" rx="1.8" fill="#FFFFFF" />
          <text
            x="9"
            y="13"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize="8"
            fill="#00529C"
          >
            B
          </text>
          <text
            x="31"
            y="14.2"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="11.5"
            letterSpacing="0.4"
            fill="#FFFFFF"
          >
            BRI
          </text>
        </svg>
      </div>
    );
  }

  // BNI
  if (key.includes('BNI')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 48 20" className="h-4 w-full">
          <rect x="2" y="15.5" width="44" height="2" rx="1" fill="#F15A23" />
          <text
            x="24"
            y="13"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize="12.5"
            letterSpacing="0.5"
            fill="#005E6A"
          >
            BNI
          </text>
        </svg>
      </div>
    );
  }

  // Mandiri
  if (key.includes('MANDIRI')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 56 22" className="h-4.5 w-full">
          <path
            d="M32 4.5C38 2 45 2 52 5.2C45 4.4 38 4.8 32 7.2Z"
            fill="#FFB81C"
          />
          <text
            x="28"
            y="16.5"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="11.5"
            letterSpacing="-0.2"
            fill="#003D79"
          >
            mandiri
          </text>
        </svg>
      </div>
    );
  }

  // Alfamart / Alfamidi
  if (key.includes('ALFA')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#FECACA] bg-white px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 52 22" className="h-4.5 w-full">
          <rect x="2" y="2" width="48" height="2.4" rx="1" fill="#D91F26" />
          <rect x="2" y="17.6" width="48" height="2.4" rx="1" fill="#005EB8" />
          <rect x="2" y="15.2" width="48" height="1.8" rx="0.9" fill="#FCD116" />
          <text
            x="26"
            y="13.2"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize="10.5"
            fill="#D91F26"
          >
            Alfamart
          </text>
        </svg>
      </div>
    );
  }

  // Indomaret
  if (key.includes('INDOMARET')) {
    return (
      <div
        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#BFDBFE] bg-white px-1"
        aria-hidden="true"
      >
        <svg viewBox="0 0 56 22" className="h-4.5 w-full">
          <rect x="2" y="2" width="16" height="2.6" rx="1" fill="#005EB8" />
          <rect x="20" y="2" width="16" height="2.6" rx="1" fill="#FCD116" />
          <rect x="38" y="2" width="16" height="2.6" rx="1" fill="#E31E24" />
          <text
            x="28"
            y="15.5"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize="9.2"
            fill="#005EB8"
          >
            Indomaret
          </text>
        </svg>
      </div>
    );
  }

  // Generic fallback
  return (
    <div
      className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md border border-[#DDE5F0] bg-[#F8FAFD] font-display text-xs font-bold text-[#003EE0]"
      aria-hidden="true"
    >
      PAY
    </div>
  );
}
