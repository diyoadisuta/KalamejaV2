import React, { useRef } from 'react';
import { Download, Images, SlidersHorizontal } from 'lucide-react';
import { getSheetDimensions, getSheetTabLabel, getSlotPageTag } from '../data/calendarData';
import type { CalendarConfig, CalendarSheet, PageConfig, SheetSide } from '../types/calendar';
import { CalendarMockup } from './CalendarMockup';

interface OverviewGridProps {
  config: CalendarConfig;
  sheets: CalendarSheet[];
  activeSheetIndex: number;
  activeSide: SheetSide;
  onEditSheetSide: (sheetIndex: number, side: SheetSide) => void;
  onBatchUploadPhotos: (files: FileList) => void;
  onExportPage: (page: PageConfig, dims: { widthCm: number; heightCm: number }) => void;
}

export const OverviewGrid: React.FC<OverviewGridProps> = ({
  config,
  sheets,
  activeSheetIndex,
  activeSide,
  onEditSheetSide,
  onBatchUploadPhotos,
  onExportPage,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isDouble = config.printSides === 'double';
  const totalSides = sheets.length * (isDouble ? 2 : 1);

  return (
    <div className="max-w-[1320px] mx-auto px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E6EB]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Semua Lembar Kalender {config.calendarType === 'wall' ? 'Dinding' : 'Meja'} (
            {sheets.length} Lembar)
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            {isDouble ? '2 Sisi (Bolak-Balik)' : '1 Sisi (Depan Saja)'} ·{' '}
            <span className="font-mono-num">{totalSides} sisi cetak</span> ·{' '}
            {config.customCoverSize ? (
              <span className="font-mono-num">
                Cover Depan {config.frontCoverWidthCm.toFixed(1)}×
                {config.frontCoverHeightCm.toFixed(1)} · Isi {config.widthCm.toFixed(1)}×
                {config.heightCm.toFixed(1)}
                {sheets.length >= 2
                  ? ` · Cover Belakang ${config.backCoverWidthCm.toFixed(1)}×${config.backCoverHeightCm.toFixed(1)}`
                  : ''}{' '}
                cm
              </span>
            ) : (
              <span className="font-mono-num">
                {config.widthCm.toFixed(1)} × {config.heightCm.toFixed(1)} cm
              </span>
            )}{' '}
            · Klik sisi mana pun untuk mengedit gambar
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#D4D7DF] rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Images className="w-4 h-4 text-[#52525B]" />
            Upload Banyak File Sekaligus
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onBatchUploadPhotos(e.target.files);
              }
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {isDouble ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-7">
          {sheets.map((sheet, idx) => {
            const dims = getSheetDimensions(config, idx, sheets.length);
            return (
              <div
                key={sheet.id}
                className={`bg-white rounded-xl border overflow-hidden transition-colors ${
                  idx === activeSheetIndex ? 'border-[#18181B]' : 'border-[#E4E6EB]'
                }`}
              >
                <div className="px-4 py-2.5 border-b border-[#ECEEF2] bg-[#FAFBFD] flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#18181B] truncate">
                    {getSheetTabLabel(idx, sheets.length, config.printSides)} (Lembar{' '}
                    {sheet.sheetNumber})
                  </span>
                  <span className="text-[#64748B] font-mono-num shrink-0">
                    {dims.widthCm.toFixed(1)} × {dims.heightCm.toFixed(1)} cm
                  </span>
                </div>

                <div className="grid grid-cols-2 divide-x divide-[#ECEEF2]">
                  {(
                    [
                      {
                        side: 'front' as SheetSide,
                        title: `${getSlotPageTag(idx, sheets.length, 'front', config.printSides)} (Depan)`,
                        page: sheet.front,
                      },
                      {
                        side: 'back' as SheetSide,
                        title: `${getSlotPageTag(idx, sheets.length, 'back', config.printSides)} (Belakang)`,
                        page: sheet.back,
                      },
                    ] as const
                  ).map(({ side, title, page }) => {
                    const isActiveSide = idx === activeSheetIndex && activeSide === side;
                    return (
                      <div key={side} className="flex flex-col">
                        <button
                          type="button"
                          onClick={() => onEditSheetSide(idx, side)}
                          className={`w-full h-[185px] flex items-center justify-center p-3.5 cursor-pointer overflow-hidden transition-colors ${
                            isActiveSide ? 'bg-[#E5E9F0]' : 'bg-[#EEF0F4] hover:bg-[#E7EBF2]'
                          }`}
                        >
                          <CalendarMockup
                            config={config}
                            page={page}
                            compact
                            maxWidthPx={210}
                            maxHeightPx={155}
                            overrideWidthCm={dims.widthCm}
                            overrideHeightCm={dims.heightCm}
                          />
                        </button>
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-t border-[#ECEEF2]">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#18181B] truncate">
                              {title} · {page.label}
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">
                              {page.image.fileName ? page.image.fileName : 'Foto contoh studio'}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onEditSheetSide(idx, side)}
                              title="Edit sisi ini di studio"
                              className="p-1.5 rounded-md text-[#52525B] hover:text-[#18181B] hover:bg-[#F2F4F7] transition-colors cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onExportPage(page, dims)}
                              title="Unduh Mockup PNG"
                              className="p-1.5 rounded-md text-[#52525B] hover:text-[#18181B] hover:bg-[#F2F4F7] transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mt-7">
          {sheets.map((sheet, idx) => {
            const page = sheet.front;
            const dims = getSheetDimensions(config, idx, sheets.length);
            const isCurrent = idx === activeSheetIndex;
            return (
              <div
                key={sheet.id}
                className={`bg-white rounded-xl border transition-colors flex flex-col overflow-hidden ${
                  isCurrent ? 'border-[#18181B]' : 'border-[#E4E6EB] hover:border-[#94A3B8]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onEditSheetSide(idx, 'front')}
                  className="w-full h-[200px] bg-[#EEF0F4] flex items-center justify-center p-4 cursor-pointer overflow-hidden"
                >
                  <CalendarMockup
                    config={config}
                    page={page}
                    compact
                    maxWidthPx={225}
                    maxHeightPx={168}
                    overrideWidthCm={dims.widthCm}
                    overrideHeightCm={dims.heightCm}
                  />
                </button>
                <div className="px-4 py-3 flex items-center justify-between gap-2 border-t border-[#ECEEF2]">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#18181B] truncate">
                      Lbr {sheet.sheetNumber} · {dims.categoryLabel}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate font-mono-num">
                      {dims.widthCm.toFixed(1)}×{dims.heightCm.toFixed(1)} cm · {page.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditSheetSide(idx, 'front')}
                      title="Edit lembar ini di studio"
                      className="p-1.5 rounded-md text-[#52525B] hover:text-[#18181B] hover:bg-[#F2F4F7] transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportPage(page, dims)}
                      title="Unduh Mockup PNG"
                      className="p-1.5 rounded-md text-[#52525B] hover:text-[#18181B] hover:bg-[#F2F4F7] transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
