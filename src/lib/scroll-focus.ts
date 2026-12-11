/**
 * Utilitas auto-scroll dan penyorotan fokus halus agar setiap klik tombol,
 * formulir edit, maupun perpindahan menu langsung mengarah ke targetnya.
 */

export interface ScrollFocusOptions {
  block?: ScrollLogicalPosition;
  focusInput?: boolean;
  flash?: boolean;
  delayMs?: number;
}

function triggerHighlightFlash(el: HTMLElement) {
  el.classList.remove('sigap-focus-flash');
  // Paksa reflow agar animasi ulang berjalan mulus
  void el.offsetWidth;
  el.classList.add('sigap-focus-flash');
  window.setTimeout(() => {
    el.classList.remove('sigap-focus-flash');
  }, 1650);
}

export function scrollToElement(
  target: HTMLElement | string | null | undefined,
  options: ScrollFocusOptions = {}
): void {
  if (typeof window === 'undefined' || !target) return;

  const {
    block = 'center',
    focusInput = false,
    flash = true,
    delayMs = 40,
  } = options;

  const run = () => {
    const el =
      typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;

    el.scrollIntoView({
      behavior: 'smooth',
      block,
      inline: 'nearest',
    });

    if (flash) {
      triggerHighlightFlash(el);
    }

    if (focusInput) {
      const firstField = el.querySelector<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >(
        'input:not([type="hidden"]):not([type="file"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'
      );
      if (firstField) {
        window.setTimeout(() => {
          try {
            firstField.focus({ preventScroll: true });
          } catch {
            // Abaikan pada browser lama
          }
        }, 260);
      }
    }
  };

  if (delayMs > 0) {
    window.setTimeout(() => window.requestAnimationFrame(run), delayMs);
  } else {
    window.requestAnimationFrame(run);
  }
}

export function scrollToTop(behavior: ScrollBehavior = 'smooth'): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: 0, behavior });
}
