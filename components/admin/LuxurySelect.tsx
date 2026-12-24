'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';

export interface LuxurySelectOption {
  value: string;
  label: string;
  dotColor?: string;
}

interface LuxurySelectProps {
  value: string;
  options: LuxurySelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export default function LuxurySelect({
  value,
  options,
  onChange,
  placeholder = 'Pilih...',
  disabled = false,
  className = '',
}: LuxurySelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((p) => !p)}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 text-left text-xs font-semibold text-[#0F172A] shadow-xs transition-all cursor-pointer select-none ${
          open
            ? 'border-[#0047FF] ring-2 ring-[#0047FF]/15'
            : 'border-[#DCE4F0] hover:border-[#93C5FD]'
        } disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected?.dotColor && (
            <span className={`h-2 w-2 rounded-full shrink-0 ${selected.dotColor}`} />
          )}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#526075] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#0047FF]' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute left-0 right-0 top-full z-50 mt-1.5 min-w-[170px] overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white p-1.5 shadow-[0_12px_36px_rgba(15,23,42,0.14)]"
          >
            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {options.map((opt) => {
                const isActive = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF6FF] text-[#0047FF]'
                        : 'text-[#334155] hover:bg-[#F8FAFD]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {opt.dotColor && (
                        <span className={`h-2 w-2 rounded-full shrink-0 ${opt.dotColor}`} />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-[#0047FF]" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
