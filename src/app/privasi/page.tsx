import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';

export default function PrivasiPage() {
  return (
    <SplitLayoutShell
      eyebrow="PERLINDUNGAN DATA PRIBADI"
      title="Kebijakan Privasi"
      description="Penjelasan mengenai bagaimana data pengunjung dan swafoto verifikasi dikumpulkan, dilindungi, dan digunakan dalam layanan SIGAP TAMU."
    >
      <article className="sigap-card p-6 sm:p-8 space-y-6 max-w-4xl">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E7E5E4]">
          <div className="w-10 h-10 rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="font-heading text-lg font-bold text-[#1C1917]">
              Komitmen Perlindungan Data Pengunjung
            </h2>
            <p className="text-xs text-[#78716C]">
              Selaras dengan prinsip Undang-Undang Pelindungan Data Pribadi (UU PDP)
            </p>
          </div>
        </div>

        <section className="space-y-2 text-sm text-[#292524] leading-relaxed">
          <h3 className="font-bold text-[#1C1917]">1. Data yang Dikumpulkan</h3>
          <p>
            Saat Anda mengisi Rencana Kunjungan atau Daftar Hadir Tamu melalui SIGAP
            TAMU, sistem mencatat nama lengkap, asal instansi/lembaga, nomor WhatsApp
            aktif, tujuan kunjungan, maksud kedatangan, waktu masuk/keluar, NIK/NIP
            (bersifat opsional), serta swafoto verifikasi kamera langsung.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#292524] leading-relaxed">
          <h3 className="font-bold text-[#1C1917]">2. Tujuan Penggunaan Data</h3>
          <p>
            Seluruh data digunakan semata-mata untuk administrasi penerimaan tamu,
            penyampaian disposisi kepada pimpinan atau pejabat terkait, konfirmasi
            jadwal kunjungan, statistik agregat anonim pelayanan publik, serta audit
            keamanan lingkungan kantor.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#292524] leading-relaxed">
          <h3 className="font-bold text-[#1C1917]">
            3. Pembatasan Akses &amp; Penyamaran Layar Publik
          </h3>
          <p>
            Nomor WhatsApp dan NIK/NIP pengunjung tidak pernah ditampilkan secara utuh
            pada layar umum maupun dasbor statistik publik. Informasi lengkap hanya
            dapat diakses oleh Pimpinan, Sekretaris, dan Petugas Meja Depan yang
            terotorisasi melalui Panel Internal.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#292524] leading-relaxed">
          <h3 className="font-bold text-[#1C1917]">
            4. Penyimpanan &amp; Hak Pengunjung
          </h3>
          <p>
            Data tersimpan pada sistem administrasi resmi instansi dan dikelola sesuai
            ketentuan kearsipan. Apabila Anda memerlukan pembaruan atau koreksi data
            kunjungan, silakan menghubungi petugas meja depan atau sekretariat instansi.
          </p>
        </section>

        <div className="pt-4 border-t border-[#E7E5E4] flex flex-wrap gap-2.5">
          <Link href="/" className="sigap-btn-primary text-xs">
            Kembali ke Dashboard
          </Link>
          <Link href="/buku-tamu" className="sigap-btn-secondary text-xs">
            Ke Daftar Hadir Tamu
          </Link>
        </div>
      </article>
    </SplitLayoutShell>
  );
}
