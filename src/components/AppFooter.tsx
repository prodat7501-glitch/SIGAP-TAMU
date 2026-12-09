export function AppFooter() {
  return (
    <footer className="no-print border-t border-[#E7E5E4] bg-[#F5F5F4] text-[#57534E] mt-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
        <div>
          <span className="font-semibold text-[#1C1917]">SIGAP TAMU</span> — Layanan
          Buku Tamu Digital &amp; Manajemen Kunjungan Instansi.
        </div>
        <div className="text-[#78716C]">
          Data kunjungan dilindungi dan hanya digunakan untuk keperluan administrasi
          pelayanan kantor.
        </div>
      </div>
    </footer>
  );
}
