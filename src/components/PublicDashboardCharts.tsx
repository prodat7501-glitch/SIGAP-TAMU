'use client';

import { formatVisitCategory } from '@/lib/formatters';
import type { PublicDashboardStats } from '@/types/sigap';

interface PublicDashboardChartsProps {
  stats: PublicDashboardStats;
}

const WARM_DONUT_PALETTE = [
  '#7F1D1D', // Deep Maroon
  '#B45309', // Muted Brass
  '#15803D', // Emerald Forest
  '#44403C', // Warm Charcoal
  '#B91C1C', // Terracotta Red
  '#D97706', // Warm Gold
  '#881337', // Burgundy
  '#166534', // Deep Forest
  '#78350F', // Bronze
  '#57534E', // Stone Charcoal
  '#9A3412', // Burnt Copper
];

export function PublicDashboardCharts({ stats }: PublicDashboardChartsProps) {
  // 1. Area Chart Data (Tren Mingguan)
  const weeks = stats.tren_mingguan || [];
  const maxWeekVal = Math.max(1, ...weeks.map((w) => w.jumlah));
  const chartW = 680;
  const chartH = 190;
  const padL = 34;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const weekPoints = weeks.map((w, idx) => {
    const x =
      weeks.length > 1
        ? padL + (idx / (weeks.length - 1)) * innerW
        : padL + innerW / 2;
    const y = padT + innerH - (w.jumlah / maxWeekVal) * innerH;
    return { ...w, x, y };
  });

  const linePath = weekPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    weekPoints.length > 0
      ? `${linePath} L ${weekPoints[weekPoints.length - 1].x.toFixed(1)} ${(
          padT + innerH
        ).toFixed(1)} L ${weekPoints[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  // 2. Donut Chart Data (Dinamis sesuai seluruh Maksud Kunjungan yang tercatat)
  const rawCategoryEntries = Object.entries(stats.per_kategori || {}).reduce<
    Record<string, number>
  >((acc, [rawKey, rawCount]) => {
    const label = formatVisitCategory(rawKey);
    const val = Number(rawCount) || 0;
    if (val > 0) {
      acc[label] = (acc[label] || 0) + val;
    }
    return acc;
  }, {});

  const sortedCategories = Object.entries(rawCategoryEntries).sort(
    (a, b) => b[1] - a[1]
  );

  const categoryTotal = sortedCategories.reduce((sum, [, count]) => sum + count, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;
  const donutSegments = sortedCategories.map(([label, count], idx) => {
    const pct = categoryTotal > 0 ? count / categoryTotal : 0;
    const dash = pct * circumference;
    const segment = {
      key: label,
      label,
      count,
      pct: Math.round(pct * 100),
      color: WARM_DONUT_PALETTE[idx % WARM_DONUT_PALETTE.length],
      dash,
      offset: runningOffset,
    };
    runningOffset += dash;
    return segment;
  });

  // 3. Top Tujuan Kunjungan
  const topTargets = stats.per_tujuan || [];
  const maxTargetCount = Math.max(1, ...topTargets.map((t) => t.jumlah));

  // 4. Per Jam & Per Hari
  const perJam = stats.per_jam || [];
  const maxJamCount = Math.max(1, ...perJam.map((j) => j.jumlah));

  const perHari = stats.per_hari || [];
  const maxHariCount = Math.max(1, ...perHari.map((h) => h.jumlah));

  return (
    <div className="space-y-5">
      {/* Row 3: Grafik Tren Kunjungan per Minggu */}
      <section className="sigap-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#1C1917]">
              Jumlah Kunjungan per Minggu
            </h3>
            <p className="text-xs text-[#78716C]">
              Perkembangan jumlah tamu dalam rentang tanggal yang dipilih.
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-[#FDF2F2] text-[#7F1D1D] border border-[#F8D7DA]">
            {stats.rentang_dari} s.d. {stats.rentang_sampai}
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full min-w-[460px] h-48 sm:h-52"
            role="img"
            aria-label="Grafik tren jumlah kunjungan per minggu"
          >
            <defs>
              <linearGradient id="maroonAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7F1D1D" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#7F1D1D" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Garis Grid Horizontal */}
            {(maxWeekVal <= 1 ? [0, 1] : [0, 0.5, 1]).map((step) => {
              const y = padT + innerH - step * innerH;
              const val = Math.round(step * maxWeekVal);
              return (
                <g key={step}>
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={y}
                    y2={y}
                    stroke="#E7E5E4"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#78716C"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#maroonAreaGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#7F1D1D"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {weekPoints.map((pt) => (
              <g key={pt.minggu}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="4"
                  fill="#FFFFFF"
                  stroke="#7F1D1D"
                  strokeWidth="2.5"
                />
                <text
                  x={pt.x}
                  y={pt.y - 9}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#292524"
                >
                  {pt.jumlah}
                </text>
                <text
                  x={pt.x}
                  y={chartH - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#78716C"
                >
                  {pt.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </section>

      {/* Row 4: Maksud Kunjungan (Donut) & Jumlah Per Tujuan (Horizontal Bar) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="sigap-card p-5 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#1C1917]">
              Maksud &amp; Kategori Kunjungan
            </h3>
            <p className="text-xs text-[#78716C]">
              Proporsi keperluan tamu yang tercatat pada buku tamu.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="relative w-36 h-36 shrink-0">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#F5F5F4"
                  strokeWidth="18"
                />
                {categoryTotal > 0 &&
                  donutSegments.map((seg) =>
                    seg.count > 0 ? (
                      <circle
                        key={seg.key}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="18"
                        strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
                        strokeDashoffset={-seg.offset}
                      />
                    ) : null
                  )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-heading text-xl font-bold text-[#1C1917]">
                  {categoryTotal}
                </span>
                <span className="text-[10px] text-[#78716C] uppercase tracking-wider">
                  Tamu
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5 max-h-48 overflow-y-auto pr-1">
              {donutSegments.length === 0 ? (
                <p className="text-xs text-[#78716C]">
                  Belum ada data maksud kunjungan pada rentang tanggal ini.
                </p>
              ) : (
                donutSegments.map((seg) => (
                  <div
                    key={seg.key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="text-[#292524] font-medium truncate">
                        {seg.label}
                      </span>
                    </div>
                    <span className="text-[#57534E] shrink-0">
                      <strong className="text-[#1C1917]">{seg.count}</strong> ({seg.pct}%)
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="sigap-card p-5 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#1C1917]">
              Jumlah Per Tujuan Kunjungan
            </h3>
            <p className="text-xs text-[#78716C]">
              Distribusi kunjungan berdasarkan pejabat atau bidang yang dituju.
            </p>
          </div>

          {topTargets.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#78716C]">
              Belum ada data kunjungan pada rentang tanggal yang dipilih.
            </div>
          ) : (
            <div className="space-y-3">
              {topTargets.map((item) => {
                const widthPct = Math.max(
                  6,
                  Math.round((item.jumlah / maxTargetCount) * 100)
                );
                return (
                  <div key={item.tujuan} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#292524] truncate">
                        {item.tujuan}
                      </span>
                      <span className="font-bold text-[#7F1D1D] shrink-0">
                        {item.jumlah}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded bg-[#F5F5F4] border border-[#E7E5E4] overflow-hidden">
                      <div
                        className="h-full rounded bg-[#7F1D1D]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Row 5: Kunjungan per Jam & Kunjungan per Hari Kerja */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="sigap-card p-5 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#1C1917]">
              Kunjungan per Jam
            </h3>
            <p className="text-xs text-[#78716C]">
              Sebaran waktu kedatangan tamu sepanjang jam operasional (07.00–17.00).
            </p>
          </div>

          <div className="grid grid-cols-11 gap-1.5 items-end h-40 pt-3">
            {perJam.map((slot) => {
              const heightPct =
                slot.jumlah > 0
                  ? Math.max(10, Math.round((slot.jumlah / maxJamCount) * 100))
                  : 4;
              const isPeak = slot.jam === stats.jam_tersibuk && slot.jumlah > 0;
              return (
                <div
                  key={slot.jam}
                  className="flex flex-col items-center gap-1 h-full justify-end"
                >
                  <span className="text-[10px] font-semibold text-[#57534E]">
                    {slot.jumlah > 0 ? slot.jumlah : ''}
                  </span>
                  <div className="w-full bg-[#F5F5F4] rounded-t border border-[#E7E5E4] h-28 flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t transition-all ${
                        isPeak ? 'bg-[#B45309]' : 'bg-[#7F1D1D]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-[#78716C]">
                    {slot.jam.slice(0, 2)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="sigap-card p-5 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#1C1917]">
              Kunjungan per Hari Kerja
            </h3>
            <p className="text-xs text-[#78716C]">
              Perbandingan jumlah kedatangan tamu pada hari Senin hingga Jumat.
            </p>
          </div>

          <div className="grid grid-cols-5 gap-3 items-end h-40 pt-3">
            {perHari.map((day) => {
              const heightPct =
                day.jumlah > 0
                  ? Math.max(10, Math.round((day.jumlah / maxHariCount) * 100))
                  : 4;
              const isPeak = day.hari === stats.hari_tersibuk && day.jumlah > 0;
              return (
                <div
                  key={day.hari}
                  className="flex flex-col items-center gap-1.5 h-full justify-end"
                >
                  <span className="text-xs font-bold text-[#292524]">
                    {day.jumlah}
                  </span>
                  <div className="w-full max-w-[46px] bg-[#F5F5F4] rounded-t border border-[#E7E5E4] h-28 flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t transition-all ${
                        isPeak ? 'bg-[#B45309]' : 'bg-[#7F1D1D]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-[#57534E]">
                    {day.hari}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
