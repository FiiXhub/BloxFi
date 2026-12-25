'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';

// Popup hanya boleh tampil di storefront utama ("/").
const HIDDEN_PREFIXES = [
  '/panel',
  '/terms',
  '/privacy',
  '/refund',
  '/about',
  '/contact',
  '/faq',
];

export default function AnnouncementPopup() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const isMainStorefront = pathname === '/';

  useEffect(() => {
    if (!isMainStorefront) {
      setIsOpen(false);
      return;
    }
    const seen = sessionStorage.getItem('bloxfi_popup_seen');
    if (!seen) {
      const timer = setTimeout(() => setIsOpen(true), 800);
      return () => clearTimeout(timer);
    }
  }, [isMainStorefront]);

  // Halaman panel admin dan halaman legal tidak pernah menampilkan popup.
  const isHiddenPage = HIDDEN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const shouldRender = isMainStorefront && !isHiddenPage;

  const handleClose = () => {
    sessionStorage.setItem('bloxfi_popup_seen', '1');
    setIsOpen(false);
  };

  return (
    <AnimatePresence>
      {isOpen && shouldRender && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          onClick={handleClose}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

          {/* Modal */}
          <motion.div
            initial={{ scale: 0.85, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.85, opacity: 0, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="relative z-10 w-full max-w-xs sm:max-w-sm rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClose();
              }}
              className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/70 transition-all hover:scale-110 active:scale-95 cursor-pointer"
              aria-label="Tutup"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Klik area card langsung mengarah ke Saluran WhatsApp Bloxfi.id */}
            <a
              href="https://whatsapp.com/channel/0029VbBZoJf0gcfKnZKJFr1m"
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleClose}
              className="block cursor-pointer"
              aria-label="Join Saluran WhatsApp Bloxfi.id"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/mascots/WhatsApp%20Image%202026-12-25%20at%2010.16.50.jpeg"
                alt="Join Saluran WhatsApp Bloxfi.id"
                className="w-full h-auto block"
                style={{ maxHeight: '80vh', objectFit: 'cover', objectPosition: 'top' }}
              />
            </a>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
