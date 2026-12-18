'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Clock, User } from 'lucide-react';
import { RobuxIcon } from '@/components/BrandIcons';
import type { QuickPickTarget } from '@/components/HeroBento';
import { RobuxCoin3D } from '@/components/RobuxPackageCard';
import { formatIDR, formatRobux } from '@/lib/pricing';
import type { PublicStorefrontData, ServiceType } from '@/lib/types';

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

export default function RecentOrdersStrip({
  data,
  onQuickPick,
}: RecentOrdersStripProps) {
  const hasRealOrders = data.recentOrders.length > 0;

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
        className="flex flex-wrap items-end justify-between gap-2 mb-3"
      >
        <div>
          <h2 className="font-display text-lg sm:text-[19px] font-bold text-[#0F172A]">
            {hasRealOrders ? 'Pembelian Terakhir' : 'Pilihan Cepat Populer'}
          </h2>
          <p className="text-xs text-[#526075]">
            {hasRealOrders
              ? 'Aktivitas transaksi terbaru yang sudah terkonfirmasi di BloxFi.'
              : 'Klik salah satu paket di bawah untuk langsung mengisi form order. Transaksi nyata yang lunas akan tampil otomatis di sini.'}
          </p>
        </div>
      </motion.div>

      {hasRealOrders ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {data.recentOrders.slice(0, 4).map((order, idx) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.25, delay: idx * 0.04, ease: EASE_OUT }}
              whileHover={{ y: -2 }}
              className="flex items-center gap-2.5 rounded-xl border border-[#DCE4F0] bg-white px-3 py-2.5 shadow-[0_1px_6px_rgba(15,23,42,0.025)]"
            >
              <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F4F8FF]">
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
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-[13px] font-bold text-[#0047FF] truncate tabular-nums">
                  {order.itemName ? (
                    <span className="truncate text-[#0F172A]">
                      {order.itemName}
                    </span>
                  ) : (
                    <>
                      <RobuxIcon className="h-3 w-3 shrink-0" />
                      <span>{formatRobux(order.robuxAmount)} R$</span>
                    </>
                  )}
                </p>
                <p className="text-xs text-[#475569] truncate">
                  {SERVICE_SHORT_LABEL[order.serviceType]} ·{' '}
                  <span className="font-medium text-[#0F172A]">
                    {order.maskedUsername}
                  </span>
                </p>
              </div>

              <span className="shrink-0 text-[#0047FF]" title={order.status}>
                {order.status === 'completed' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-[#0047FF]" />
                )}
              </span>
            </motion.div>
          ))}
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
              className="group flex items-center justify-between gap-2 rounded-lg border border-[#DCE4F0] bg-white px-3 py-2.5 text-left transition-[border-color,box-shadow] duration-150 hover:border-[#0047FF] hover:shadow-[0_4px_12px_rgba(0,71,255,0.08)] shadow-[0_1px_4px_rgba(15,23,42,0.025)] cursor-pointer"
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
