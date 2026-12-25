'use client';

import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useState } from 'react';
import Footer from './Footer';
import HeroBento, { type QuickPickTarget } from './HeroBento';
import { GuidePageView, OrderTrackerView } from './HowItWorksAndTracker';
import MobileBottomNav from './MobileBottomNav';
import BloxFiAssistant from './BloxFiAssistant';
import Navbar from './Navbar';
import OrderWorkbench from './OrderWorkbench';
import RecentOrdersStrip from './RecentOrdersStrip';
import ReviewSection from './ReviewSection';
import type { StorefrontTab } from '@/lib/navigation';
import { smoothScrollToTop } from '@/lib/smooth-scroll';
import type { PublicStorefrontData, ServiceType } from '@/lib/types';

const IOS_PAGE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function StorefrontClient({
  initialData,
}: {
  initialData: PublicStorefrontData;
}) {
  const [activeTab, setActiveTab] = useState<StorefrontTab>('beranda');
  const [activeService, setActiveService] =
    useState<ServiceType>('robux_username');
  const [quickPick, setQuickPick] = useState<
    (QuickPickTarget & { nonce: number }) | null
  >(null);

  const handleNavigate = (tab: StorefrontTab, service?: ServiceType) => {
    setActiveTab(tab);

    // Handle tab baru per-service
    if (tab === 'robux_username') {
      setActiveService('robux_username');
    } else if (tab === 'robux_5hari') {
      setActiveService('robux_5hari');
    } else if (tab === 'robux_instan') {
      setActiveService('robux_instan');
    } else if (tab === 'item_game') {
      setActiveService('item_game');
    } else if (tab === 'beli_robux') {
      if (service && service !== 'item_game') {
        setActiveService(service);
      } else if (activeService === 'item_game') {
        setActiveService('robux_username');
      }
    }

    smoothScrollToTop();
  };

  const isRobuxTab = (tab: StorefrontTab) =>
    tab === 'beli_robux' ||
    tab === 'robux_username' ||
    tab === 'robux_5hari' ||
    tab === 'robux_instan';

  const handleOpenService = (service: ServiceType) => {
    if (service === 'item_game') {
      handleNavigate('item_game', 'item_game');
    } else if (service === 'robux_username') {
      handleNavigate('robux_username', service);
    } else if (service === 'robux_5hari') {
      handleNavigate('robux_5hari', service);
    } else if (service === 'robux_instan') {
      handleNavigate('robux_instan', service);
    } else {
      handleNavigate('beli_robux', service);
    }
  };

  const handleQuickPick = (target: QuickPickTarget) => {
    setActiveService(target.service);
    setQuickPick({ ...target, nonce: Date.now() });
    if (target.service === 'item_game') {
      setActiveTab('item_game');
    } else if (target.service === 'robux_username') {
      setActiveTab('robux_username');
    } else if (target.service === 'robux_5hari') {
      setActiveTab('robux_5hari');
    } else if (target.service === 'robux_instan') {
      setActiveTab('robux_instan');
    } else {
      setActiveTab('beli_robux');
    }
    smoothScrollToTop();
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col pb-[72px] md:pb-0">
        <Navbar activeTab={activeTab} onNavigate={handleNavigate} />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            {activeTab === 'beranda' && (
              <motion.div
                key="page-beranda"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: IOS_PAGE_EASE }}
              >
                <HeroBento
                  data={initialData}
                  activeService={activeService}
                  onOpenService={handleOpenService}
                  onQuickPick={handleQuickPick}
                  onNavigate={handleNavigate}
                />
                <RecentOrdersStrip
                  data={initialData}
                  onQuickPick={handleQuickPick}
                />
                <ReviewSection
                  initialReviews={initialData.reviews}
                  initialSummary={initialData.reviewSummary}
                />
              </motion.div>
            )}

            {isRobuxTab(activeTab) && (
              <motion.div
                key="page-beli-robux"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: IOS_PAGE_EASE }}
              >
                <OrderWorkbench
                  mode="robux"
                  data={initialData}
                  activeService={
                    activeService === 'item_game'
                      ? 'robux_username'
                      : activeService
                  }
                  onSelectService={(svc) => {
                    setActiveService(svc);
                    if (svc === 'robux_username') setActiveTab('robux_username');
                    else if (svc === 'robux_5hari') setActiveTab('robux_5hari');
                    else if (svc === 'robux_instan') setActiveTab('robux_instan');
                  }}
                  onBackHome={() => handleNavigate('beranda')}
                  quickPick={quickPick}
                />
              </motion.div>
            )}

            {activeTab === 'item_game' && (
              <motion.div
                key="page-item-game"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: IOS_PAGE_EASE }}
              >
                <OrderWorkbench
                  mode="item"
                  data={initialData}
                  activeService="item_game"
                  onSelectService={setActiveService}
                  onBackHome={() => handleNavigate('beranda')}
                  quickPick={quickPick}
                />
              </motion.div>
            )}

            {activeTab === 'cara_beli' && (
              <motion.div
                key="page-cara-beli"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: IOS_PAGE_EASE }}
              >
                <GuidePageView
                  onBackHome={() => handleNavigate('beranda')}
                  onStartOrder={handleOpenService}
                />
              </motion.div>
            )}

            {activeTab === 'cek_pesanan' && (
              <motion.div
                key="page-cek-pesanan"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: IOS_PAGE_EASE }}
              >
                <OrderTrackerView
                  onBackHome={() => handleNavigate('beranda')}
                  whatsappUrl={initialData.whatsappUrl}
                  whatsappAdminLogin={initialData.whatsappAdminLogin}
                  whatsappAdminGamepass={initialData.whatsappAdminGamepass}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <Footer data={initialData} onNavigate={handleNavigate} />
        <MobileBottomNav activeTab={activeTab} onNavigate={handleNavigate} />
        <BloxFiAssistant
          whatsappUrl={initialData.whatsappUrl}
          operatingHours={initialData.operatingHours}
          onNavigateCekPesanan={() => handleNavigate('cek_pesanan')}
        />
      </div>
    </MotionConfig>
  );
}
