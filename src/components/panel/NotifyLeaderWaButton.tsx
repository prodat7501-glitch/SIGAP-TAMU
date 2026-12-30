'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, MessageCircle, Send } from 'lucide-react';
import {
  formatPlanDateIndo,
  formatPlanTimeWita,
  formatVisitCategory,
  formatWhatsAppLink,
} from '@/lib/formatters';
import type { OfficialRecord } from '@/types/sigap';

interface NotifyLeaderWaButtonProps {
  kind: 'GUEST' | 'PLAN';
  code: string;
  guestName: string;
  instansi: string;
  rombongan: number;
  tujuan: string;
  kategori: string;
  maksud: string;
  waktuLabel?: string;
  tanggalRencana?: string;
  jamRencana?: string;
  officials: OfficialRecord[];
}

function buildLeaderWaUrl(
  phone: string | undefined,
  recipientLabel: string,
  props: NotifyLeaderWaButtonProps
): string {
  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : '';
  const panelUrl = originUrl ? `${originUrl.replace(/\/$/, '')}/panel` : '';

  const scheduleLine =
    props.kind === 'PLAN'
      ? `• Rencana Jadwal: ${formatPlanDateIndo(props.tanggalRencana)}, Pukul ${formatPlanTimeWita(props.jamRencana)} WITA`
      : `• Waktu Hadir: ${props.waktuLabel || 'Hari ini'} WITA`;

  const lines = [
    `Yth. *${recipientLabel}*,`,
    '',
    props.kind === 'PLAN'
      ? 'Mohon izin menyampaikan informasi *Rencana Kunjungan* melalui Front Office *KPU Kabupaten Gorontalo*:'
      : 'Mohon izin menyampaikan informasi *ada tamu hadir di lobi* melalui Front Office *KPU Kabupaten Gorontalo*:',
    `• Kode: *${props.code}*`,
    `• Nama: *${props.guestName}* (${props.rombongan || 1} orang)`,
    `• Instansi: ${props.instansi}`,
    `• Tujuan: ${props.tujuan}`,
    `• Maksud: ${formatVisitCategory(props.kategori)}`,
    `• Keperluan: ${props.maksud}`,
    scheduleLine,
    '',
    'Mohon arahan melalui Panel Internal SIGAP TAMU.',
    ...(panelUrl ? [panelUrl] : []),
  ];

  const encodedText = encodeURIComponent(lines.join('\n'));
  const baseWa = formatWhatsAppLink(phone);
  if (baseWa !== '#') {
    return `${baseWa}?text=${encodedText}`;
  }
  return `https://api.whatsapp.com/send?text=${encodedText}`;
}

export function NotifyLeaderWaButton(props: NotifyLeaderWaButtonProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [open]);

  const lowerTarget = String(props.tujuan || '').toLowerCase();
  const targetOfficial =
    props.officials.find(
      (o) =>
        String(o.nama_pejabat || '').trim().length >= 3 &&
        lowerTarget.includes(String(o.nama_pejabat || '').toLowerCase())
    ) ||
    (lowerTarget.includes('pimpinan instansi')
      ? props.officials.find((o) => o.id_pejabat.toUpperCase() === 'PIM-01')
      : undefined);

  const secretaryOfficial = props.officials.find(
    (o) =>
      o.id_pejabat.toUpperCase() === 'SEK-01' ||
      String(o.jabatan || '').toLowerCase().includes('sekretaris')
  );

  const targets: Array<{
    key: string;
    label: string;
    sub: string;
    phone?: string;
    url: string;
  }> = [];

  if (targetOfficial) {
    targets.push({
      key: `target-${targetOfficial.id_pejabat}`,
      label: targetOfficial.nama_pejabat,
      sub: targetOfficial.no_whatsapp_pejabat
        ? `Pejabat Tujuan • ${targetOfficial.no_whatsapp_pejabat}`
        : 'Pejabat Tujuan • Pilih kontak di WA',
      phone: targetOfficial.no_whatsapp_pejabat,
      url: buildLeaderWaUrl(
        targetOfficial.no_whatsapp_pejabat,
        targetOfficial.nama_pejabat,
        props
      ),
    });
  }

  if (
    secretaryOfficial &&
    (!targetOfficial ||
      secretaryOfficial.id_pejabat !== targetOfficial.id_pejabat)
  ) {
    targets.push({
      key: `sek-${secretaryOfficial.id_pejabat}`,
      label: 'Sekretariat / Sekretaris',
      sub: secretaryOfficial.no_whatsapp_pejabat
        ? `${secretaryOfficial.nama_pejabat} • ${secretaryOfficial.no_whatsapp_pejabat}`
        : `${secretaryOfficial.nama_pejabat} • Pilih kontak di WA`,
      phone: secretaryOfficial.no_whatsapp_pejabat,
      url: buildLeaderWaUrl(
        secretaryOfficial.no_whatsapp_pejabat,
        secretaryOfficial.nama_pejabat,
        props
      ),
    });
  }

  if (targets.length === 0) {
    const fallbackUrl = buildLeaderWaUrl(
      undefined,
      'Pimpinan / Sekretariat KPU Kab. Gorontalo',
      props
    );
    return (
      <a
        href={fallbackUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#7F1D1D] bg-[#FDF2F2] hover:bg-[#FEE2E2] border border-[#F8D7DA] transition-colors"
        title="Buka WhatsApp untuk meneruskan info tamu ke Pimpinan atau Sekretariat"
      >
        <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>WA Pimpinan / Sekretariat</span>
      </a>
    );
  }

  if (targets.length === 1) {
    const single = targets[0];
    return (
      <a
        href={single.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#7F1D1D] bg-[#FDF2F2] hover:bg-[#FEE2E2] border border-[#F8D7DA] transition-colors"
        title={single.sub}
      >
        <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>Kirim ke WA {single.label.split(',')[0].slice(0, 18)}</span>
      </a>
    );
  }

  return (
    <div ref={wrapRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#7F1D1D] bg-[#FDF2F2] hover:bg-[#FEE2E2] border border-[#F8D7DA] transition-colors cursor-pointer"
        title="Sampaikan info ada tamu ke WhatsApp Pimpinan atau Sekretariat"
      >
        <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>Kabari WA Pimpinan / Sekr.</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
          strokeWidth={1.75}
        />
      </button>

      {open && (
        <div className="absolute left-0 bottom-full mb-1.5 z-30 w-64 rounded-lg bg-white border border-[#E7E5E4] shadow-lg overflow-hidden sigap-dropdown-in">
          <div className="px-3 py-2 bg-[#FAF9F6] border-b border-[#E7E5E4] text-[10.5px] font-bold uppercase tracking-wider text-[#78716C]">
            Pilih Penerima Info Tamu
          </div>
          <div className="divide-y divide-[#F5F5F4]">
            {targets.map((t) => (
              <a
                key={t.key}
                href={t.url}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpen(false)}
                className="flex flex-col gap-0.5 px-3 py-2.5 hover:bg-[#FDF2F2] transition-colors"
              >
                <span className="text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5">
                  <MessageCircle
                    className="w-3.5 h-3.5 text-[#15803D] shrink-0"
                    strokeWidth={1.75}
                  />
                  <span className="truncate">{t.label}</span>
                </span>
                <span className="text-[11px] text-[#57534E] pl-5 truncate">
                  {t.sub}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
