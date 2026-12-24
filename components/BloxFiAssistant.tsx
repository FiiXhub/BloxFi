'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUp,
  EyeOff,
  Loader2,
  MessageCircle,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  time: string;
}

interface BloxFiAssistantProps {
  whatsappUrl: string;
  operatingHours: string;
  onNavigateCekPesanan?: () => void;
}

const QUICK_QUESTIONS = [
  'Bagaimana cara beli Robux Via Username vs Pending 5 Hari?',
  'Berapa harga Robux dan stok live saat ini?',
  'Bagaimana cara cek status pesanan / invoice saya?',
  'Apakah layanan Via Login aman untuk akun Roblox?',
  'Metode pembayaran apa saja yang tersedia?',
];

function nowTime() {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export default function BloxFiAssistant({
  whatsappUrl,
  operatingHours,
  onNavigateCekPesanan,
}: BloxFiAssistantProps) {
  const [open, setOpen] = useState(false);
  const [hiddenBadge, setHiddenBadge] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Halo! Saya Asisten BloxFi. Tanyakan apa saja seputar cara beli Robux (Via Username, Pending 5 Hari, Via Login), harga & stok live, cek invoice, maupun kendala pesanan.',
      time: nowTime(),
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendQuestion(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: clean,
      time: nowTime(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: clean }),
      });
      const json = (await res.json()) as { reply?: string; error?: string };
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: json.reply || json.error || 'Maaf, coba tanyakan kembali ya.',
          time: nowTime(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: 'Koneksi terganggu. Kamu bisa langsung hubungi tim kami lewat tombol WhatsApp di bawah.',
          time: nowTime(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleReset() {
    setMessages([
      {
        id: 'welcome-' + Date.now(),
        sender: 'bot',
        text: 'Halo! Saya Asisten BloxFi. Tanyakan apa saja seputar cara beli Robux (Via Username, Pending 5 Hari, Via Login), harga & stok live, cek invoice, maupun kendala pesanan.',
        time: nowTime(),
      },
    ]);
  }

  if (hiddenBadge && !open) {
    return (
      <button
        type="button"
        onClick={() => { setHiddenBadge(false); setOpen(true); }}
        className="fixed bottom-20 right-3 z-40 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-white/95 px-3 text-xs font-semibold text-[#0047FF] shadow-lg backdrop-blur-md hover:bg-[#EFF6FF] lg:bottom-5 lg:right-5 cursor-pointer"
        title="Tampilkan Asisten BloxFi"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>Asisten</span>
      </button>
    );
  }

  return (
    <>
      {/* Floating Launcher Button (Foto 6 style) */}
      {!open && (
        <div className="fixed bottom-20 right-4 z-40 lg:bottom-6 lg:right-6">
          <div className="relative">
            <button
              type="button"
              onClick={() => setHiddenBadge(true)}
              aria-label="Sembunyikan asisten"
              title="Sembunyikan tombol asisten"
              className="absolute -right-1 -top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#0F172A] text-white shadow-md hover:bg-[#334155] cursor-pointer"
            >
              <EyeOff className="h-3 w-3" />
            </button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setOpen(true)}
              aria-label="Buka Asisten BloxFi"
              className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#0047FF] bg-white shadow-[0_10px_28px_rgba(0,71,255,0.3)] cursor-pointer overflow-hidden"
            >
              <Image
                src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                alt="Asisten BloxFi"
                width={42}
                height={42}
                className="object-cover"
              />
            </motion.button>
          </div>
        </div>
      )}

      {/* Assistant Chat Panel (Foto 7 Desktop & Foto 8 Mobile) */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-0 bottom-0 top-12 z-50 flex flex-col bg-white shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:top-auto sm:h-[580px] sm:w-[400px] sm:rounded-3xl sm:border sm:border-[#DCE4F0] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F7] bg-white px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] overflow-hidden">
                  <Image src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png" alt="BloxFi" width={28} height={28} className="object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                    Asisten BloxFi
                  </p>
                  <p className="text-[11px] text-[#526075] truncate">
                    Panduan order, harga live &amp; cek invoice
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset percakapan"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="Tutup asisten"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Chat Body */}
            <div ref={listRef} className="flex-1 overflow-y-auto bg-[#F8FAFD] px-3.5 py-3 space-y-3">
              <p className="text-center text-[11px] text-[#64748B]">
                Hari Ini · Terhubung ke Layanan BloxFi ({operatingHours || '24 Jam'})
              </p>

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-end gap-2 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.sender === 'bot' && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DBEAFE] bg-white overflow-hidden">
                      <Image src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png" alt="Bot" width={20} height={20} className="object-cover" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs whitespace-pre-line ${
                      m.sender === 'user'
                        ? 'bg-[#0047FF] text-white rounded-br-sm'
                        : 'border border-[#E2E8F0] bg-white text-[#1E293B] rounded-bl-sm'
                    }`}
                  >
                    <p>{m.text.replace(/\*\*/g, '')}</p>
                    <p
                      className={`mt-1 text-right text-[10px] ${
                        m.sender === 'user' ? 'text-white/75' : 'text-[#94A3B8]'
                      }`}
                    >
                      {m.time}
                    </p>
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-[#64748B]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0047FF]" />
                  <span>Mengetik jawaban...</span>
                </div>
              )}

              {/* Quick Question Chips */}
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-medium text-[#64748B]">Pilih pertanyaan cepat:</p>
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q)}
                    className="block w-full rounded-full border border-[#DCE4F0] bg-white px-3.5 py-2 text-left text-xs font-medium text-[#0F172A] shadow-2xs hover:border-[#0047FF] hover:bg-[#EFF6FF] hover:text-[#0047FF] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Footer Shortcuts + Input */}
            <div className="border-t border-[#EEF2F7] bg-white px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#64748B]">Butuh bantuan tim langsung?</span>
                <div className="flex items-center gap-3">
                  {onNavigateCekPesanan && (
                    <button
                      type="button"
                      onClick={() => { setOpen(false); onNavigateCekPesanan(); }}
                      className="font-semibold text-[#0047FF] hover:underline cursor-pointer"
                    >
                      Cek Pesanan
                    </button>
                  )}
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#15803D] hover:underline"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendQuestion(input);
                }}
                className="flex items-center gap-2 rounded-full border border-[#DCE4F0] bg-[#F8FAFD] pl-3.5 pr-1.5 py-1 focus-within:border-[#0047FF] focus-within:bg-white"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Tanya harga, stok, cara beli, atau ketik invoice..."
                  className="h-8 flex-1 bg-transparent text-xs text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending}
                  aria-label="Kirim pertanyaan"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0047FF] text-white hover:brightness-105 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
