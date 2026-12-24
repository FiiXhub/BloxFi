'use client';

import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import robuxCoin3d from '@/src/assets/images/bloxfii_robux_coin_3d_1797464648548.jpg';
import { RobuxIcon } from '@/components/BrandIcons';

const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 30,
  mass: 0.8,
};

const BURST_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface BurstParticle {
  id: number;
  dx: number;
  dy: number;
  rotate: number;
  scale: number;
  delay: number;
  kind: 'coin' | 'gem';
}

const BURST_VECTORS: Array<Omit<BurstParticle, 'id'>> = [
  { dx: -30, dy: -28, rotate: -40, scale: 0.92, delay: 0, kind: 'coin' },
  { dx: 0, dy: -36, rotate: 22, scale: 1.05, delay: 0.02, kind: 'coin' },
  { dx: 32, dy: -26, rotate: 46, scale: 0.9, delay: 0.03, kind: 'coin' },
  { dx: -38, dy: -6, rotate: -25, scale: 0.72, delay: 0.04, kind: 'gem' },
  { dx: 38, dy: -4, rotate: 30, scale: 0.72, delay: 0.05, kind: 'gem' },
  { dx: -16, dy: -38, rotate: -18, scale: 0.76, delay: 0.03, kind: 'gem' },
  { dx: 18, dy: -37, rotate: 28, scale: 0.78, delay: 0.04, kind: 'coin' },
];

export function RobuxCoin3D({
  className = 'h-7 w-7',
  sizes = '32px',
}: {
  className?: string;
  sizes?: string;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center select-none pointer-events-none ${className}`}
    >
      <Image
        src={robuxCoin3d}
        alt=""
        aria-hidden="true"
        fill
        sizes={sizes}
        className="object-contain mix-blend-multiply"
        draggable={false}
        referrerPolicy="no-referrer"
      />
    </span>
  );
}

interface RobuxPackageCardProps {
  robuxLabel: string;
  priceLabel: string;
  metaLabel?: string;
  metaAccent?: boolean;
  selected: boolean;
  locked?: boolean;
  onSelect: () => void;
}

export default function RobuxPackageCard({
  robuxLabel,
  priceLabel,
  metaLabel,
  metaAccent = false,
  selected,
  locked = false,
  onSelect,
}: RobuxPackageCardProps) {
  const prefersReduced = useReducedMotion();
  const [burstKey, setBurstKey] = useState<number>(0);
  const [burstActive, setBurstActive] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function handleClick() {
    onSelect();
    if (!locked && !prefersReduced) {
      setBurstKey((prev) => prev + 1);
      setBurstActive(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setBurstActive(false);
      }, 620);
    }
  }

  return (
    <motion.button
      type="button"
      whileHover={prefersReduced || locked ? undefined : { y: -2.5 }}
      whileTap={prefersReduced ? undefined : { scale: 0.965, y: 1 }}
      transition={IOS_SPRING}
      onClick={handleClick}
      className={`group relative flex min-h-[60px] w-full items-center gap-2 rounded-xl border-[1.5px] px-2.5 py-2 text-left transition-[border-color,background-color,box-shadow,opacity,transform] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF] ${
        locked
          ? 'border-[#B6D0FF] bg-gradient-to-br from-[#F0F6FF] via-[#E6F0FF] to-[#DCEBFF] opacity-90 shadow-[0_3px_0_0_#B6D0FF,0_6px_14px_rgba(0,71,255,0.08)] hover:border-[#60A5FA] hover:opacity-100'
          : selected
            ? 'border-[#0047FF] bg-gradient-to-br from-[#DBEAFE] via-[#EFF6FF] to-[#BFDBFE] ring-2 ring-[#0047FF]/25 shadow-[0_4px_0_0_#0047FF,0_12px_24px_rgba(0,71,255,0.28),inset_0_1px_0_rgba(255,255,255,0.95)] z-10'
            : 'border-[#93C5FD] bg-gradient-to-br from-white via-[#EFF6FF] to-[#DBEAFE] shadow-[0_4px_0_0_#93C5FD,0_8px_18px_rgba(0,71,255,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-[#3B82F6] hover:shadow-[0_5px_0_0_#3B82F6,0_12px_22px_rgba(0,71,255,0.2)]'
      }`}
    >
      {/* Clipped inner luxury surface: subtle embossed 3D coin watermark & click sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[7px]"
      >
        {/* Subtle bottom-right luxury Robux coin watermark */}
        <span
          className={`absolute -right-2 -bottom-2.5 h-11 w-11 rotate-12 transition-[opacity,transform] duration-300 ${
            selected
              ? 'opacity-[0.14] scale-105'
              : 'opacity-[0.06] group-hover:opacity-[0.11] group-hover:scale-105'
          }`}
        >
          <Image
            src={robuxCoin3d}
            alt=""
            fill
            sizes="44px"
            className="object-contain mix-blend-multiply"
            draggable={false}
            referrerPolicy="no-referrer"
          />
        </span>

        {/* Luxury diagonal satin shimmer sweep on click */}
        <AnimatePresence>
          {burstActive && (
            <motion.span
              key={`sheen-${burstKey}`}
              initial={{ x: '-130%', opacity: 0.85 }}
              animate={{ x: '220%', opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.52, ease: BURST_EASE }}
              className="absolute inset-y-0 left-0 w-1/2 -skew-x-24 bg-gradient-to-r from-transparent via-[#00B8F5]/28 to-transparent will-change-transform"
            />
          )}
        </AnimatePresence>
      </span>

      {/* Left 3D Sapphire & Platinum Robux Coin Medallion */}
      <span
        className={`relative flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-md border transition-[border-color,background-color,transform] duration-200 ${
          selected
            ? 'border-[#BFDBFE] bg-white shadow-[0_2px_8px_rgba(0,71,255,0.16)] scale-[1.04]'
            : 'border-[#E8EEF6] bg-[#F8FAFD] group-hover:border-[#CBD5E1] group-hover:bg-white'
        }`}
      >
        <motion.span
          key={burstActive ? `coin-pop-${burstKey}` : 'coin-idle'}
          initial={burstActive ? { scale: 0.8, rotate: -14 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={IOS_SPRING}
          className="flex items-center justify-center"
        >
          <RobuxCoin3D className="h-6 w-6" sizes="24px" />
        </motion.span>

        {/* Radial ripple ring on click */}
        <AnimatePresence>
          {burstActive && (
            <motion.span
              key={`ring-${burstKey}`}
              initial={{ scale: 0.55, opacity: 0.7 }}
              animate={{ scale: 2.15, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.46, ease: BURST_EASE }}
              className="pointer-events-none absolute inset-0 rounded-md border border-[#0066FF] will-change-transform"
            />
          )}
        </AnimatePresence>
      </span>

      {/* Compact Luxury Text Block */}
      <span className="relative z-10 min-w-0 flex-1 pr-3">
        <span className="flex items-baseline gap-1 font-display text-sm font-bold leading-tight text-[#0F172A] tabular-nums">
          <span className="truncate">{robuxLabel}</span>
          <span className="text-xs font-semibold text-[#526075]">R$</span>
        </span>
        {metaLabel && (
          <span
            className={`block text-xs font-medium leading-tight mt-0.5 truncate tabular-nums ${
              metaAccent ? 'text-[#003EE0]' : 'text-[#526075]'
            }`}
          >
            {metaLabel}
          </span>
        )}
        <span
          className={`block mt-0.5 text-xs font-semibold leading-tight tabular-nums truncate ${
            selected ? 'text-[#003EE0]' : 'text-[#334155]'
          }`}
        >
          {priceLabel}
        </span>
      </span>

      {/* Top-right compact selection check */}
      {selected && (
        <motion.span
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={IOS_SPRING}
          className="absolute top-1.5 right-1.5 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#0047FF] text-white shadow-[0_2px_6px_rgba(0,71,255,0.3)]"
        >
          <Check className="h-2.5 w-2.5 stroke-[3]" />
        </motion.span>
      )}

      {/* Floating Robux Particle Burst Overlay (overflows card cleanly on click!) */}
      <AnimatePresence>
        {burstActive && (
          <span
            key={`burst-${burstKey}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-visible"
          >
            {BURST_VECTORS.map((p, idx) => (
              <motion.span
                key={idx}
                initial={{
                  x: 0,
                  y: 0,
                  scale: 0.35,
                  rotate: 0,
                  opacity: 1,
                }}
                animate={{
                  x: p.dx,
                  y: p.dy,
                  scale: [0.4, p.scale, p.scale * 0.65],
                  rotate: p.rotate,
                  opacity: [1, 1, 0],
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.56,
                  delay: p.delay,
                  ease: BURST_EASE,
                }}
                className="absolute will-change-transform"
              >
                {p.kind === 'coin' ? (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/95 shadow-[0_2px_6px_rgba(0,71,255,0.35)] ring-1 ring-[#0047FF]/25">
                    <RobuxIcon className="h-2.5 w-2.5 text-[#0047FF]" />
                  </span>
                ) : (
                  <span className="block h-1.5 w-1.5 rotate-45 rounded-[1px] bg-gradient-to-tr from-[#0047FF] to-[#00C2FF] shadow-[0_0_6px_rgba(0,184,245,0.6)]" />
                )}
              </motion.span>
            ))}
          </span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
