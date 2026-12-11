'use client';

import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  X,
} from 'lucide-react';
import { changeOwnPin } from '@/lib/gas-api';

interface ChangePinModalProps {
  token: string;
  userName: string;
  userId: string;
  onTokenRefreshed?: (newToken: string) => void;
  onClose: () => void;
}

export function ChangePinModal({
  token,
  userName,
  userId,
  onTokenRefreshed,
  onClose,
}: ChangePinModalProps) {
  const [pinLama, setPinLama] = useState('');
  const [pinBaru, setPinBaru] = useState('');
  const [konfirmasiPin, setKonfirmasiPin] = useState('');
  const [showPins, setShowPins] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const oldClean = pinLama.trim();
    const newClean = pinBaru.trim();
    const confirmClean = konfirmasiPin.trim();

    if (!oldClean) {
      setErrorMsg('Mohon masukkan PIN lama Anda.');
      return;
    }
    if (newClean.length < 6 || newClean.length > 24 || /\s/.test(newClean)) {
      setErrorMsg('PIN baru harus terdiri dari 6 hingga 24 karakter tanpa spasi.');
      return;
    }
    if (newClean !== confirmClean) {
      setErrorMsg('Konfirmasi PIN baru tidak cocok.');
      return;
    }
    if (newClean === oldClean) {
      setErrorMsg('PIN baru harus berbeda dari PIN lama Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await changeOwnPin({
        token,
        pin_lama: oldClean,
        pin_baru: newClean,
        konfirmasi_pin: confirmClean,
      });
      if (res.data?.token && onTokenRefreshed) {
        onTokenRefreshed(res.data.token);
      }
      setSuccessMsg(
        res.message ||
          'PIN akses Anda berhasil diperbarui. Gunakan PIN baru saat masuk berikutnya.'
      );
      setPinLama('');
      setPinBaru('');
      setKonfirmasiPin('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memperbarui PIN akses Anda.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl max-w-md w-full overflow-hidden border border-[#E7E5E4] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#1C1917] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#7F1D1D] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-white" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading text-sm font-bold truncate">
                Ubah PIN Akses Pribadi
              </h3>
              <p className="text-[11px] text-[#D6D3D1] truncate">
                {userName} ({userId})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#D6D3D1] hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Tutup jendela ubah PIN"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {successMsg ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 flex items-start gap-2.5 text-xs text-[#166534]">
                <CheckCircle2
                  className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]"
                  strokeWidth={1.75}
                />
                <div className="space-y-1">
                  <p className="font-bold">PIN Berhasil Diperbarui</p>
                  <p className="leading-relaxed">{successMsg}</p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="sigap-btn-primary text-xs px-4 py-2"
                >
                  Selesai
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-xs text-[#57534E] leading-relaxed">
                Demi keamanan akun, gunakan kombinasi minimal 6 digit/karakter yang
                mudah Anda ingat namun sulit ditebak. Jika lupa PIN, hubungi Super
                Admin untuk pengaturan ulang.
              </p>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="pin_lama"
                    className="block text-xs font-semibold text-[#292524] mb-1"
                  >
                    PIN Lama <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="pin_lama"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="current-password"
                    required
                    value={pinLama}
                    onChange={(e) => setPinLama(e.target.value)}
                    placeholder="Masukkan PIN saat ini"
                    className="sigap-input text-sm tracking-wider"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pin_baru"
                    className="block text-xs font-semibold text-[#292524] mb-1"
                  >
                    PIN Baru (Minimal 6 Karakter){' '}
                    <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="pin_baru"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    maxLength={24}
                    value={pinBaru}
                    onChange={(e) => setPinBaru(e.target.value)}
                    placeholder="Contoh: 741852"
                    className="sigap-input text-sm tracking-wider"
                  />
                </div>

                <div>
                  <label
                    htmlFor="konfirmasi_pin_baru"
                    className="block text-xs font-semibold text-[#292524] mb-1"
                  >
                    Ulangi PIN Baru <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="konfirmasi_pin_baru"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    maxLength={24}
                    value={konfirmasiPin}
                    onChange={(e) => setKonfirmasiPin(e.target.value)}
                    placeholder="Ketik ulang PIN baru"
                    className="sigap-input text-sm tracking-wider"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#57534E] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showPins}
                    onChange={(e) => setShowPins(e.target.checked)}
                    className="accent-[#7F1D1D]"
                  />
                  <span className="inline-flex items-center gap-1">
                    {showPins ? (
                      <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                    ) : (
                      <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                    )}
                    Tampilkan karakter PIN
                  </span>
                </label>
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 flex items-start gap-2 text-xs text-[#991B1B]">
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
                    strokeWidth={1.75}
                  />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E7E5E4]">
                <button
                  type="button"
                  onClick={onClose}
                  className="sigap-btn-secondary text-xs py-2 px-3.5"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="sigap-btn-primary text-xs py-2 px-4"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan PIN Baru</span>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
