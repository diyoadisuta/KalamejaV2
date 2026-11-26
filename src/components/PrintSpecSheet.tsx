import React from 'react';
import { Download, FileImage } from 'lucide-react';
import {
  cmToPx300Dpi,
  getMaxCalendarDimensions,
  getWireCountForWidth,
  PAPER_THEMES,
  type SheetDimensionsInfo,
  STAND_COLORS,
  WIRE_COLORS,
} from '../data/calendarData';
import type { CalendarConfig, PageConfig, SheetSide } from '../types/calendar';
import { getSpineWireWidthCm } from '../utils/exportMockup';

interface PrintSpecSheetProps {
  config: CalendarConfig;
  activePage: PageConfig;
  activeSheetNumber: number;
  activeSheetDims: SheetDimensionsInfo;
  activeSide: SheetSide;
  isExporting: boolean;
  onExportMockup: () => void;
  onExportFlat: () => void;
}

export const PrintSpecSheet: React.FC<PrintSpecSheetProps> = ({
  config,
  activePage,
  activeSheetNumber,
  activeSheetDims,
  activeSide,
  isExporting,
  onExportMockup,
  onExportFlat,
}) => {
  const widthMm = Math.round(config.widthCm * 10);
  const heightMm = Math.round(config.heightCm * 10);
  const bleedW = widthMm + 6;
  const bleedH = heightMm + 6;
  const safeW = Math.max(20, widthMm - 10);
  const safeH = Math.max(20, heightMm - (config.bindingStyle === 'wire-o' ? 22 : 10));
  const pxW = cmToPx300Dpi(config.widthCm);
  const pxH = cmToPx300Dpi(config.heightCm);

  const spineWidthCm = getSpineWireWidthCm(config);
  const wireLoops = getWireCountForWidth(spineWidthCm);
  const { maxWidthCm, maxHeightCm } = getMaxCalendarDimensions(config);
  const isDouble = config.printSides === 'double';
  const totalPrintableSides = config.sheetCount * (isDouble ? 2 : 1);
  const ringGauge =
    config.sheetCount <= 8
      ? '5/16" (7.9 mm)'
      : config.sheetCount <= 12
        ? '3/8" (9.5 mm)'
        : '7/16" (11.1 mm)';

  const paper = PAPER_THEMES.find((p) => p.id === config.paperThemeId) ?? PAPER_THEMES[0];
  const stand = STAND_COLORS.find((s) => s.id === config.standColorId) ?? STAND_COLORS[0];
  const wire = WIRE_COLORS.find((w) => w.id === config.wireColorId) ?? WIRE_COLORS[0];

  const sideTitle = `Lembar ${activeSheetNumber} (${activeSheetDims.categoryLabel}) · ${
    activeSide === 'front' ? 'Depan' : 'Belakang'
  }`;

  const coverRows: Array<{ label: string; value: string; note: string }> = config.customCoverSize
    ? [
        {
          label: 'Ukuran Cover Depan (Lembar 1)',
          value: `${config.frontCoverWidthCm.toFixed(1)} × ${config.frontCoverHeightCm.toFixed(1)} cm · ${cmToPx300Dpi(config.frontCoverWidthCm)} × ${cmToPx300Dpi(config.frontCoverHeightCm)} px`,
          note: `Bleed +3 mm: ${(config.frontCoverWidthCm + 0.6).toFixed(1)} × ${(config.frontCoverHeightCm + 0.6).toFixed(1)} cm (300 DPI)`,
        },
        ...(config.sheetCount >= 2
          ? [
              {
                label: `Ukuran Cover Belakang (Lembar ${config.sheetCount})`,
                value: `${config.backCoverWidthCm.toFixed(1)} × ${config.backCoverHeightCm.toFixed(1)} cm · ${cmToPx300Dpi(config.backCoverWidthCm)} × ${cmToPx300Dpi(config.backCoverHeightCm)} px`,
                note: `Bleed +3 mm: ${(config.backCoverWidthCm + 0.6).toFixed(1)} × ${(config.backCoverHeightCm + 0.6).toFixed(1)} cm (300 DPI)`,
              },
            ]
          : []),
      ]
    : [];

  const rows: Array<{ label: string; value: string; note: string }> = [
    {
      label: 'Konfigurasi Lembar & Sisi',
      value: `${config.sheetCount} Lembar · ${isDouble ? '2 Sisi (Bolak-Balik)' : '1 Sisi (Depan Saja)'} · ${totalPrintableSides} Halaman Cetak`,
      note: isDouble
        ? 'Cetak bolak-balik kepala-ketemu-kepala (tumble/top-flip) agar sisi belakang tegak saat dibalik'
        : 'Sisi belakang kertas polos mengikuti warna bahan kertas',
    },
    ...coverRows,
    {
      label: config.customCoverSize ? 'Ukuran Lembar Isi (Trim Size)' : 'Ukuran Jadi (Trim Size)',
      value: `${config.widthCm.toFixed(1)} × ${config.heightCm.toFixed(1)} cm (${widthMm} × ${heightMm} mm)`,
      note: config.customCoverSize
        ? 'Berlaku untuk seluruh lembar isi di antara Cover Depan dan Cover Belakang'
        : 'Ukuran bersih lembar kertas setelah dipotong',
    },
    {
      label: config.customCoverSize
        ? 'Bleed Lembar Isi (+3 mm)'
        : 'Ukuran Cetak dengan Bleed (+3 mm)',
      value: `${(bleedW / 10).toFixed(1)} × ${(bleedH / 10).toFixed(1)} cm (${bleedW} × ${bleedH} mm)`,
      note: 'Tambahkan 3 mm di tiap sisi untuk foto penuh tanpa tepi putih',
    },
    {
      label: 'Area Aman Teks (Safe Zone)',
      value: `${(safeW / 10).toFixed(1)} × ${(safeH / 10).toFixed(1)} cm`,
      note:
        config.bindingStyle === 'wire-o'
          ? 'Termasuk jarak aman 12 mm di sisi atas untuk lubang ring spiral'
          : 'Margin aman 5 mm dari seluruh tepi potong',
    },
    {
      label: config.customCoverSize
        ? 'Resolusi Lembar Isi (300 DPI)'
        : 'Resolusi Desain Minimum (300 DPI)',
      value: `${pxW} × ${pxH} px`,
      note: 'Standar cetak offset & digital printing resolusi tajam',
    },
    {
      label: 'Jenis Jilid & Ring',
      value:
        config.bindingStyle === 'wire-o'
          ? `Twin-Loop Wire-O · ${wireLoops} lubang · Diameter ${ringGauge} · ${wire.label}`
          : config.bindingStyle === 'wood-block'
            ? 'Dudukan Blok Kayu Solid (Kartu Lepas)'
            : 'Lipat Segitiga Tanpa Ring',
      note:
        config.bindingStyle === 'wire-o'
          ? config.customCoverSize
            ? `Jarak ring disejajarkan pada lebar punggung ${spineWidthCm.toFixed(1)} cm agar lubang cover & isi presisi`
            : `Pitch 3:1 disesuaikan dengan ketebalan ${config.sheetCount} lembar Art Carton`
          : 'Tidak memerlukan pelubangan kertas bagian atas',
    },
    {
      label: 'Dudukan (Stand Hardboard)',
      value:
        config.bindingStyle === 'wood-block'
          ? `${stand.label} · Lebar ${(maxWidthCm + 1.6).toFixed(1)} cm · Tebal 2.3 cm`
          : `${stand.label} · ${maxWidthCm.toFixed(1)} × ${(maxHeightCm + config.standBaseCm).toFixed(1)} cm · Board 30 (2 mm)`,
      note: config.customCoverSize
        ? 'Ukuran hardboard otomatis mengikuti dimensi terbesar antara cover dan isi'
        : 'Total tinggi berdiri saat diletakkan di atas meja',
    },
    {
      label: `Kertas (${config.sheetCount} Lembar)`,
      value: `${paper.label} · Art Carton 260 gsm`,
      note: 'Disarankan laminasi doff (matte) agar tidak silau cahaya meja',
    },
  ];

  return (
    <div className="max-w-[1040px] mx-auto px-6 py-8 space-y-8">
      <div className="pb-6 border-b border-[#E4E6EB]">
        <h1 className="text-2xl font-semibold tracking-tight text-[#18181B]">
          Spesifikasi Produksi &amp; Ekspor
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Ringkasan teknis otomatis untuk kalender{' '}
          {config.customCoverSize ? (
            <span className="font-mono-num text-[#18181B]">
              Cover Depan {config.frontCoverWidthCm.toFixed(1)}×
              {config.frontCoverHeightCm.toFixed(1)} · Isi {config.widthCm.toFixed(1)}×
              {config.heightCm.toFixed(1)}
              {config.sheetCount >= 2
                ? ` · Cover Belakang ${config.backCoverWidthCm.toFixed(1)}×${config.backCoverHeightCm.toFixed(1)}`
                : ''}{' '}
              cm
            </span>
          ) : (
            <span className="font-mono-num text-[#18181B]">
              {config.widthCm.toFixed(1)} × {config.heightCm.toFixed(1)} cm
            </span>
          )}{' '}
          ·{' '}
          <span className="font-mono-num text-[#18181B]">
            {config.sheetCount} lembar ({isDouble ? '2 sisi' : '1 sisi'})
          </span>{' '}
          untuk diserahkan ke percetakan.
        </p>
      </div>

      {/* Export Action Pair */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E4E6EB] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#18181B]">Mockup Studio (PNG HD)</h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              Ekspor tampilan kalender berdiri lengkap dengan dudukan, ring kawat, bayangan meja,
              dan latar studio ({sideTitle} · {activePage.label}).
            </p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-[#ECEEF2]">
            <span className="text-xs font-mono-num text-[#64748B]">2400 × 1650 px · PNG</span>
            <button
              type="button"
              disabled={isExporting}
              onClick={onExportMockup}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Mockup PNG
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E4E6EB] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#18181B]">Lembar Cetak Datar (Flat PNG)</h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              Ekspor desain halaman datar tanpa dudukan dan tanpa bayangan sesuai rasio tepat{' '}
              <span className="font-mono-num">
                {activeSheetDims.widthCm}×{activeSheetDims.heightCm} cm
              </span>{' '}
              ({sideTitle} · {activePage.label}).
            </p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-[#ECEEF2]">
            <span className="text-xs font-mono-num text-[#64748B]">
              {Math.round(activeSheetDims.widthCm * 110)} ×{' '}
              {Math.round(activeSheetDims.heightCm * 110)} px · PNG
            </span>
            <button
              type="button"
              disabled={isExporting}
              onClick={onExportFlat}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#D4D7DF] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileImage className="w-3.5 h-3.5" />
              Unduh Lembar Datar
            </button>
          </div>
        </div>
      </div>

      {/* Specification Table */}
      <div className="bg-white border border-[#E4E6EB] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#ECEEF2] bg-[#FAFBFD]">
          <h2 className="text-xs font-semibold text-[#18181B]">Lembar Spesifikasi Percetakan</h2>
        </div>
        <div className="divide-y divide-[#ECEEF2]">
          {rows.map((row) => (
            <div
              key={row.label}
              className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-1 md:gap-4 items-baseline"
            >
              <div className="md:col-span-4 text-xs font-medium text-[#52525B]">{row.label}</div>
              <div className="md:col-span-4 text-xs font-semibold font-mono-num text-[#18181B]">
                {row.value}
              </div>
              <div className="md:col-span-4 text-xs text-[#64748B]">{row.note}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
