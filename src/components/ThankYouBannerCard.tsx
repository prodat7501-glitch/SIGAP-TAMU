'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';

interface ThankYouBannerCardProps {
  title?: string;
  message: string;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export function ThankYouBannerCard({
  title = 'Terima Kasih!',
  message,
  secondaryAction,
}: ThankYouBannerCardProps) {
  return (
    <section className="no-print sigap-card p-8 sm:p-10 text-center space-y-5">
      <div className="w-14 h-14 rounded-full bg-[#15803D] text-white mx-auto flex items-center justify-center shadow-sm">
        <Check className="w-7 h-7" strokeWidth={2.75} />
      </div>

      <div className="space-y-2 max-w-md mx-auto">
        <h2 className="font-heading text-2xl font-bold text-[#1C1917]">
          {title}
        </h2>
        <p className="text-sm text-[#57534E] leading-relaxed">{message}</p>
      </div>

      <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="sigap-btn-primary rounded-full px-7 py-2.5 text-sm font-bold"
        >
          Kembali ke Beranda
        </Link>

        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="sigap-btn-secondary rounded-full px-5 py-2.5 text-sm"
          >
            {secondaryAction.label}
          </button>
        )}
      </div>
    </section>
  );
}
