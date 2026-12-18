'use client';

let activeRafId: number | null = null;

function cancelActiveScroll() {
  if (activeRafId !== null) {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
}

/**
 * Apple / iOS style fluid ease-out deceleration scroll.
 * Respects prefers-reduced-motion and yields immediately on manual user touch/wheel.
 */
export function smoothScrollToY(targetY: number, durationMs = 640) {
  if (typeof window === 'undefined') return;

  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const destination = Math.min(Math.max(0, targetY), maxScroll);

  const prefersReduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReduced) {
    window.scrollTo({ top: destination, behavior: 'auto' });
    return;
  }

  cancelActiveScroll();

  const startY = window.scrollY;
  const distance = destination - startY;
  if (Math.abs(distance) < 2) return;

  const startTime = performance.now();

  const interrupt = () => {
    cancelActiveScroll();
    window.removeEventListener('touchstart', interrupt);
    window.removeEventListener('wheel', interrupt);
    window.removeEventListener('pointerdown', interrupt);
  };

  window.addEventListener('touchstart', interrupt, { passive: true });
  window.addEventListener('wheel', interrupt, { passive: true });
  window.addEventListener('pointerdown', interrupt, { passive: true });

  const step = (now: number) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    // Quintic iOS deceleration curve: brisk start, silky weightless glide to stop
    const eased = 1 - Math.pow(1 - progress, 4);

    window.scrollTo(0, startY + distance * eased);

    if (progress < 1) {
      activeRafId = window.requestAnimationFrame(step);
    } else {
      interrupt();
    }
  };

  activeRafId = window.requestAnimationFrame(step);
}

export function smoothScrollToTop() {
  smoothScrollToY(0, 620);
}

export function smoothScrollToElement(id: string, offset = 72) {
  if (typeof window === 'undefined') return;
  if (id === 'beranda') {
    smoothScrollToTop();
    return;
  }
  const el = document.getElementById(id);
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const targetY = rect.top + window.scrollY - offset;
  smoothScrollToY(targetY, 660);
}
