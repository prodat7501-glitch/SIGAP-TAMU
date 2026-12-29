'use client';

import { useEffect } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  codeLabel: string;
  itemName: string;
  description: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  open,
  title,
  codeLabel,
  itemName,
  description,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [loading, onCancel, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/75 flex items-center justify-center p-4"
      onClick={() => {
        if (!loading) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div
        className="bg-white rounded-xl max-w-md w-full border border-[#E7E5E4] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#B91C1C] text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" strokeWidth={2} />
            </span>
            <h3
              id="confirm-delete-title"
              className="font-heading text-sm font-bold text-[#7F1D1D]"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="text-[#78716C] hover:text-[#1C1917] cursor-pointer disabled:opacity-40"
            aria-label="Tutup dialog konfirmasi hapus"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs sm:text-sm text-[#44403C]">
          <div className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] px-3.5 py-2.5 space-y-0.5">
            <p className="text-[11px] font-bold text-[#7F1D1D] tracking-wide">
              {codeLabel}
            </p>
            <p className="font-bold text-[#1C1917] text-sm">{itemName}</p>
          </div>

          <p className="leading-relaxed">{description}</p>

          <p className="text-[11.5px] font-semibold text-[#991B1B]">
            Tindakan ini hanya dapat dilakukan oleh Super Admin dan tidak dapat
            dibatalkan melalui aplikasi.
          </p>
        </div>

        <div className="px-5 py-3.5 bg-[#FAF9F6] border-t border-[#E7E5E4] flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="sigap-btn-secondary text-xs py-2 px-3.5"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#B91C1C] hover:bg-[#991B1B] text-white transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            <span>{loading ? 'Menghapus...' : 'Ya, Hapus Data'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
