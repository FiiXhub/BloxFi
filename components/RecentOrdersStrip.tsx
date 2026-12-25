'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Clock, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RobuxIcon } from '@/components/BrandIcons';
import type { QuickPickTarget } from '@/components/HeroBento';
import { RobuxCoin3D } from '@/components/RobuxPackageCard';
import { formatIDR, formatRobux } from '@/lib/pricing';
import type { PublicRecentOrder, PublicStorefrontData, ServiceType } from '@/lib/types';

interface RecentOrdersStripProps {
  data: PublicStorefrontData;
  onQuickPick: (target: QuickPickTarget) => void;
}

const SERVICE_SHORT_LABEL: Record<ServiceType, string> = {
  robux_username: 'Via Username',
  robux_5hari: 'Pending 5 Hari',
  robux_instan: 'Via Login',
  item_game: 'Item Game',
};

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const MAX_RECENT_ORDERS = 8;
const AUTO_ADVANCE_MS = 3000;
const CARD_GAP = 8; // gap-2
const CARD_WIDTH_DESKTOP = 210;
const CARD_WIDTH_MOBILE = 132; // muat 3 kartu di layar mobile

function formatOrderTime(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      timeZone: 'Asia/Jakarta',
    });
  } catch {
    return '';
  }
}

function RecentOrderCard({ order }: { order: PublicRecentOrder }) {
  const themeByService: Record<ServiceType, string> = {
    robux_username: 'border-[#60A5FA] bg-gradient-to-br from-[#DBEAFE] via-[#EFF6FF] to-[#BFDBFE] shadow-[0_10px_22px_-8px_rgba(0,71,255,0.22)] hover:-translate-y-0.5',
    robux_5hari: 'border-[#A78BFA] bg-gradient-to-br from-[#EDE9FE] via-[#F5F3FF] to-[#DDD6FE] shadow-[0_10px_22px_-8px_rgba(109,40,217,0.22)] hover:-translate-y-0.5',
    robux_instan: 'border-[#22D3EE] bg-gradient-to-br from-[#CFFAFE] via-[#ECFEFF] to-[#A5F3FC] shadow-[0_10px_22px_-8px_rgba(8,145,178,0.22)] hover:-translate-y-0.5',
    item_game: 'border-[#34D399] bg-gradient-to-br from-[#D1FAE5] via-[#ECFDF5] to-[#A7F3D0] shadow-[0_10px_22px_-8px_rgba(5,150,105,0.22)] hover:-translate-y-0.5',
  };
  return (
    <div
      className={`flex h-full items-center gap-2 rounded-2xl border px-2.5 py-2 sm:px-3 sm:py-2.5 transition-transform duration-200 ${themeByService[order.serviceType] || themeByService.robux_username}`}
    >
      <div className="relative h-7 w-7 sm:h-9 sm:w-9 shrink-0 overflow-hidden rounded-lg border border-white bg-[#EFF6FF] shadow-xs">
        {order.avatarUrl ? (
          <Image
            src={order.avatarUrl}
            alt={order.maskedUsername}
            fill
            sizes="36px"
            className="object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#0047FF]">
            <User className="h-3.5 w-3.5" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-0.5 text-[11px] sm:text-[13px] font-bold tabular-nums">
          {order.itemName ? (
            <span className="truncate text-[#0F172A]">{order.itemName}</span>
          ) : (
            <>
              <RobuxIcon className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0 text-[#0047FF]" />
              <span className="text-[#0047FF] truncate">{formatRobux(order.robuxAmount)} R$</span>
            </>
          )}
        </p>
        <p className="text-[10px] sm:text-xs text-[#475569] truncate">
          <span className="font-semibold text-[#0F172A]">{order.maskedUsername}</span>
        </p>
        <p className="text-[9px] sm:text-[10px] text-[#526075] truncate">
          {SERVICE_SHORT_LABEL[order.serviceType]} · {formatOrderTime(order.createdAt)}
        </p>
      </div>

      <span className="hidden sm:inline shrink-0" title={order.status}>
        {order.status === 'completed' ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
        ) : (
          <Clock className="h-3.5 w-3.5 text-[#0047FF]" />
        )}
      </span>
    </div>
  );
}

export default function RecentOrdersStrip({
  data,
  onQuickPick,
}: RecentOrdersStripProps) {
  const hasRealOrders = data.recentOrders.length > 0;
  const recentOrders = data.recentOrders.slice(0, MAX_RECENT_ORDERS);

  // Carousel state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Reset index whenever the underlying order list changes.
  useEffect(() => {
    setCurrentIndex(0);
  }, [recentOrders.length]);

  // Auto-advance every 3 seconds; cleanup on unmount.
  useEffect(() => {
    if (!hasRealOrders || recentOrders.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % recentOrders.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(interval);
  }, [hasRealOrders, recentOrders.length]);

  const cardWidth = isMobile ? CARD_WIDTH_MOBILE : CARD_WIDTH_DESKTOP;

  const popularShortcuts: Array<{
    id: string;
    title: string;
    serviceLabel: string;
    price: string;
    isRobux: boolean;
    target: QuickPickTarget;
  }> = [
    ...data.packages.robux_username
      .filter((p) => [100, 500, 1000].includes(p.robux))
      .map((p) => ({
        id: `pop-${p.id}`,
        title: `${formatRobux(p.robux)} Robux`,
        serviceLabel: 'Via Username',
        price: formatIDR(p.price),
        isRobux: true,
        target: {
          service: 'robux_username' as ServiceType,
          packageId: p.id,
        },
      })),
    ...data.packages.robux_5hari
      .filter((p) => p.robux === 500)
      .map((p) => ({
        id: `pop-${p.id}`,
        title: `${formatRobux(p.robux)} Robux`,
        serviceLabel: 'Pending 5 Hari',
        price: formatIDR(p.price),
        isRobux: true,
        target: {
          service: 'robux_5hari' as ServiceType,
          packageId: p.id,
        },
      })),
    ...data.gameItems
      .filter((i) => i.inStock)
      .slice(0, 1)
      .map((item) => ({
        id: `pop-${item.id}`,
        title: item.name,
        serviceLabel: item.game,
        price: formatIDR(item.price),
        isRobux: false,
        target: {
          service: 'item_game' as ServiceType,
          itemId: item.id,
        },
      })),
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.26, ease: EASE_OUT }}
        className="mb-3"
      >
        <h2 className="font-display text-lg sm:text-[19px] font-bold text-[#0F172A]">
          {hasRealOrders ? 'Pembelian Terakhir' : 'Pilihan Cepat Populer'}
        </h2>
        <p className="text-xs text-[#526075]">
          {hasRealOrders
            ? 'Aktivitas transaksi terbaru yang sudah terkonfirmasi di BloxFi.'
            : 'Klik salah satu paket di bawah untuk langsung mengisi form order. Transaksi nyata yang lunas akan tampil otomatis di sini.'}
        </p>
      </motion.div>

      {hasRealOrders ? (
        <div>
          {/* Auto-scrolling horizontal carousel */}
          <div className="overflow-hidden">
            <motion.div
              className="flex"
              style={{ gap: `${CARD_GAP}px` }}
              animate={{ x: -currentIndex * (cardWidth + CARD_GAP) }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
            >
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="shrink-0"
                  style={{ width: `${cardWidth}px` }}
                >
                  <RecentOrderCard order={order} />
                </div>
              ))}
            </motion.div>
          </div>

          {/* Dot indicators */}
          {recentOrders.length > 1 && (
            <div className="mt-3 flex items-center justify-center gap-1.5">
              {recentOrders.map((order, idx) => (
                <button
                  key={`dot-${order.id}`}
                  type="button"
                  aria-label={`Lihat pesanan ${idx + 1}`}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-1.5 cursor-pointer rounded-full transition-all duration-200 ${
                    idx === currentIndex
                      ? 'w-5 bg-[#0047FF]'
                      : 'w-1.5 bg-[#CBD5E1] hover:bg-[#94A3B8]'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {popularShortcuts.map((item, idx) => (
            <motion.button
              key={item.id}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.25, delay: idx * 0.04, ease: EASE_OUT }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onQuickPick(item.target)}
              className="blx-3d-blue group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-all duration-150 hover:border-[#0047FF] hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                {item.isRobux && (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E8EEF6] bg-[#F8FAFD]">
                    <RobuxCoin3D className="h-5.5 w-5.5" sizes="22px" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-sans text-xs font-medium text-[#526075] truncate">
                    {item.serviceLabel}
                  </p>
                  <p className="font-display text-[13px] font-bold text-[#0F172A] truncate tabular-nums">
                    {item.title}
                  </p>
                  <p className="font-sans text-xs font-semibold text-[#003EE0] tabular-nums">
                    {item.price}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#526075] transition-transform group-hover:translate-x-0.5 group-hover:text-[#003EE0]" />
            </motion.button>
          ))}
        </div>
      )}
    </section>
  );
}
