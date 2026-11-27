import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  FlipHorizontal2,
  Images,
  RotateCcw,
  RotateCw,
  Upload,
} from 'lucide-react';
import { readImageFileWithMeta } from '../utils/imageCompression';
import {
  ACCENT_COLORS,
  cmToPx300Dpi,
  getSheetTabLabel,
  getSlotPageTag,
  PAGE_ROLE_OPTIONS,
  PAPER_THEMES,
  SAMPLE_PHOTOS,
  SHEET_COUNT_PRESETS,
  type SheetDimensionsInfo,
  SIZE_PRESETS,
  STAND_COLORS,
  WALL_SHEET_COUNT_PRESETS,
  WALL_SIZE_PRESETS,
  WIRE_COLORS,
} from '../data/calendarData';
import type {
  BindingStyle,
  CalendarConfig,
  CalendarSheet,
  CalendarType,
  FontStyle,
  ImageAdjustments,
  ImageFilterPreset,
  InspectorTab,
  LayoutMode,
  PageConfig,
  PrintSides,
  SheetSide,
  SizePreset,
  WallBindingStyle,
} from '../types/calendar';

interface InspectorPanelProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  config: CalendarConfig;
  sheets: CalendarSheet[];
  activeSheetIndex: number;
  activePage: PageConfig;
  activeSheetNumber: number;
  activeSheetDims: SheetDimensionsInfo;
  activeSide: SheetSide;
  onChangeCalendarType: (type: CalendarType) => void;
  onSelectSide: (side: SheetSide) => void;
  onSelectSheetAndSide: (sheetIdx: number, side: SheetSide) => void;
  onUploadFileToSlot: (sheetIdx: number, side: SheetSide, file: File) => void;
  onUpdateConfig: (patch: Partial<CalendarConfig>) => void;
  onChangeSheetCount: (count: number) => void;
  onChangePrintSides: (sides: PrintSides) => void;
  onSelectPreset: (preset: SizePreset) => void;
  onSwapOrientation: () => void;
  onUpdatePageImage: (patch: Partial<ImageAdjustments>) => void;
  onResetPageImage: () => void;
  onApplyImageToAll: () => void;
  onSwapSheetSides: () => void;
  onUpdatePageCaption: (caption: string) => void;
  onUpdatePageRole: (monthIndex: number) => void;
  onBatchUploadPhotos: (files: FileList) => void;
}

const TABS: Array<{ id: InspectorTab; label: string }> = [
  { id: 'ukuran', label: 'Ukuran' },
  { id: 'gambar', label: 'Gambar' },
  { id: 'desain', label: 'Desain' },
  { id: 'fisik', label: 'Fisik' },
];

const FILTER_PRESETS: Array<{ id: ImageFilterPreset; label: string }> = [
  { id: 'none', label: 'Normal' },
  { id: 'warm', label: 'Hangat' },
  { id: 'mono', label: 'Monokrom' },
  { id: 'muted', label: 'Redup' },
  { id: 'crisp', label: 'Tajam' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  activeTab,
  onTabChange,
  config,
  sheets,
  activeSheetIndex,
  activePage,
  activeSheetNumber,
  activeSheetDims,
  activeSide,
  onChangeCalendarType,
  onSelectSide,
  onSelectSheetAndSide,
  onUploadFileToSlot,
  onUpdateConfig,
  onChangeSheetCount,
  onChangePrintSides,
  onSelectPreset,
  onSwapOrientation,
  onUpdatePageImage,
  onResetPageImage,
  onApplyImageToAll,
  onSwapSheetSides,
  onUpdatePageCaption,
  onUpdatePageRole,
  onBatchUploadPhotos,
}) => {
  const singleFileInputRef = useRef<HTMLInputElement | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);
  const slotFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSlotRef = useRef<{ sheetIdx: number; side: SheetSide } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleSingleFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    void readImageFileWithMeta(file).then((parsed) => {
      if (!parsed) return;
      onUpdatePageImage({
        src: parsed.src,
        fileName: parsed.fileName,
        naturalWidth: parsed.naturalWidth,
        naturalHeight: parsed.naturalHeight,
        offsetX: 0,
        offsetY: 0,
        zoom: 1,
        rotation: 0,
      });
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 1) {
      onBatchUploadPhotos(e.dataTransfer.files);
    } else if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleSingleFile(e.dataTransfer.files[0]);
    }
  };

  const isWall = config.calendarType === 'wall';
  const pxW = cmToPx300Dpi(activeSheetDims.widthCm);
  const pxH = cmToPx300Dpi(activeSheetDims.heightCm);
  const ratio = (activeSheetDims.widthCm / activeSheetDims.heightCm).toFixed(2);
  const isDouble = config.printSides === 'double';
  const totalSides = config.sheetCount * (isDouble ? 2 : 1);

  const sizePresets = isWall ? WALL_SIZE_PRESETS : SIZE_PRESETS;
  const sheetPresets = isWall ? WALL_SHEET_COUNT_PRESETS : SHEET_COUNT_PRESETS;
  const minW = isWall ? 18 : 10;
  const maxW = isWall ? 60 : 30;
  const minH = isWall ? 24 : 8;
  const maxH = isWall ? 80 : 28;
  const minCoverW = isWall ? 15 : 10;
  const minCoverH = isWall ? 12 : 6;

  return (
    <aside className="w-full lg:w-[356px] xl:w-[372px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-[#E4E6EB] flex flex-col lg:h-[calc(100vh-57px)]">
      {/* Calendar Type + Design Mode + Segmented Inspector Tabs */}
      <div className="px-4 pt-3.5 pb-3 border-b border-[#ECEEF2] shrink-0 space-y-2">
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
          <button
            type="button"
            onClick={() => onChangeCalendarType('desk')}
            className={`py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !isWall
                ? 'bg-[#18181B] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            Kalender Meja
          </button>
          <button
            type="button"
            onClick={() => onChangeCalendarType('wall')}
            className={`py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isWall
                ? 'bg-[#18181B] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            Kalender Dinding
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
          <button
            type="button"
            onClick={() => onUpdateConfig({ designMode: 'builder' })}
            className={`py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              config.designMode === 'builder'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            Buat Desain
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateConfig({ designMode: 'ready-artwork' });
              if (activeTab === 'desain') onTabChange('gambar');
            }}
            className={`py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              config.designMode === 'ready-artwork'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            Tempel File Sendiri
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const label =
              tab.id === 'gambar' && config.designMode === 'ready-artwork' ? 'File' : tab.label;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#64748B] hover:text-[#18181B]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 overflow-y-auto studio-scroll px-5 py-5 space-y-6">
        {/* ================= TAB 1: UKURAN & LEMBAR ================= */}
        {activeTab === 'ukuran' && (
          <>
            {/* Sheet Count & 1-Sided vs 2-Sided Control */}
            <section className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[#18181B]">
                  Sisi Cetak &amp; Jumlah Lembar
                </h2>
                <span className="text-[11px] font-mono-num text-[#64748B]">
                  {totalSides} sisi total
                </span>
              </div>

              {/* 1 Sisi vs 2 Sisi Bolak-Balik */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F2F4F7] rounded-lg">
                <button
                  type="button"
                  onClick={() => onChangePrintSides('single')}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    !isDouble
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  1 Sisi (Depan)
                </button>
                <button
                  type="button"
                  onClick={() => onChangePrintSides('double')}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    isDouble
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  2 Sisi (Bolak-Balik)
                </button>
              </div>

              {/* Quick Sheet Count Presets */}
              <div className="grid grid-cols-4 gap-1.5">
                {sheetPresets.map((p) => {
                  const active = config.sheetCount === p.count;
                  return (
                    <button
                      key={p.count}
                      type="button"
                      onClick={() => onChangeSheetCount(p.count)}
                      className={`py-2 px-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                        active
                          ? 'border-[#18181B] bg-[#F8FAFC] text-[#18181B]'
                          : 'border-[#E4E6EB] bg-white text-[#52525B] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="text-xs font-semibold font-mono-num">{p.label}</div>
                      <div className="text-[10px] text-[#64748B] truncate mt-0.5">{p.hint}</div>
                    </button>
                  );
                })}
              </div>

              {/* Custom Sheet Count Slider + Numeric Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="sheet-count" className="text-xs font-medium text-[#52525B]">
                    Jumlah Lembar Kustom
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="sheet-count"
                      type="number"
                      min={1}
                      max={16}
                      step={1}
                      value={config.sheetCount}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(16, Math.round(Number(e.target.value) || 1)));
                        onChangeSheetCount(val);
                      }}
                      className="w-14 px-2 py-1 text-right text-xs font-mono-num border border-[#E2E5EC] rounded-md focus:outline-none focus:border-[#18181B]"
                    />
                    <span className="text-xs text-[#64748B]">lbr</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={1}
                  max={16}
                  step={1}
                  value={config.sheetCount}
                  onChange={(e) => onChangeSheetCount(Number(e.target.value))}
                  className="studio-slider"
                />
              </div>
            </section>

            <div className="h-px bg-[#ECEEF2]" />

            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[13px] font-semibold text-[#18181B]">
                  {isWall ? 'Preset Ukuran Dinding' : 'Preset Ukuran Meja'}
                </h2>
                <button
                  type="button"
                  onClick={onSwapOrientation}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] hover:text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Tukar Orientasi
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {sizePresets.map((preset) => {
                  const isActive = config.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectPreset(preset)}
                      className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#18181B] bg-[#F8FAFC] text-[#18181B]'
                          : 'border-[#E4E6EB] bg-white text-[#3F3F46] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{preset.label}</div>
                      <div className="text-[11px] font-mono-num text-[#64748B] mt-0.5">
                        {preset.shortDesc}
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ presetId: 'custom' })}
                  className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    config.presetId === 'custom'
                      ? 'border-[#18181B] bg-[#F8FAFC] text-[#18181B]'
                      : 'border-[#E4E6EB] bg-white text-[#3F3F46] hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">Ukuran Kustom</div>
                  <div className="text-[11px] font-mono-num text-[#64748B] mt-0.5">
                    Bebas (cm)
                  </div>
                </button>
              </div>
            </section>

            <div className="h-px bg-[#ECEEF2]" />

            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-[#18181B]">
                  {config.customCoverSize ? 'Dimensi Lembar Isi' : 'Dimensi Kertas Kalender'}
                </h2>
                {config.customCoverSize && config.sheetCount >= 3 && (
                  <span className="text-[11px] font-mono-num text-[#64748B]">
                    Lbr 2–{config.sheetCount - 1}
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="width-cm" className="text-xs font-medium text-[#52525B]">
                    Lebar {config.customCoverSize ? 'Isi' : ''} (cm)
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="width-cm"
                      type="number"
                      min={minW}
                      max={maxW}
                      step={0.5}
                      value={config.widthCm}
                      onChange={(e) => {
                        const val = Math.max(minW, Math.min(maxW, Number(e.target.value) || minW));
                        onUpdateConfig({ widthCm: val, presetId: 'custom' });
                      }}
                      className="w-16 px-2 py-1 text-right text-xs font-mono-num border border-[#E2E5EC] rounded-md focus:outline-none focus:border-[#18181B]"
                    />
                    <span className="text-xs text-[#64748B]">cm</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={minW}
                  max={maxW}
                  step={0.5}
                  value={config.widthCm}
                  onChange={(e) =>
                    onUpdateConfig({ widthCm: Number(e.target.value), presetId: 'custom' })
                  }
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="height-cm" className="text-xs font-medium text-[#52525B]">
                    Tinggi {config.customCoverSize ? 'Isi' : ''} (cm)
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="height-cm"
                      type="number"
                      min={minH}
                      max={maxH}
                      step={0.5}
                      value={config.heightCm}
                      onChange={(e) => {
                        const val = Math.max(minH, Math.min(maxH, Number(e.target.value) || minH));
                        onUpdateConfig({ heightCm: val, presetId: 'custom' });
                      }}
                      className="w-16 px-2 py-1 text-right text-xs font-mono-num border border-[#E2E5EC] rounded-md focus:outline-none focus:border-[#18181B]"
                    />
                    <span className="text-xs text-[#64748B]">cm</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={minH}
                  max={maxH}
                  step={0.5}
                  value={config.heightCm}
                  onChange={(e) =>
                    onUpdateConfig({ heightCm: Number(e.target.value), presetId: 'custom' })
                  }
                  className="studio-slider"
                />
              </div>

              {/* Independent Front & Back Cover Sizing Toggle */}
              <div className="pt-2 border-t border-[#ECEEF2] space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#18181B]">
                      Bedakan Ukuran Cover Depan &amp; Belakang
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      Atur dimensi sampul depan &amp; belakang terpisah dari isi
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.customCoverSize}
                    onClick={() => onUpdateConfig({ customCoverSize: !config.customCoverSize })}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      config.customCoverSize ? 'bg-[#18181B]' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        config.customCoverSize ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {config.customCoverSize && (
                  <div className="space-y-4 pt-1">
                    {/* Cover Depan (Lembar 1) */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#18181B]">
                          Cover Depan (Lbr 1)
                        </span>
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateConfig({
                                frontCoverWidthCm: config.widthCm,
                                frontCoverHeightCm: Math.max(
                                  minCoverH,
                                  Number((config.heightCm - (isWall ? 6 : 3)).toFixed(1))
                                ),
                              })
                            }
                            className="text-[#1E3A8A] hover:text-[#1D4ED8] font-medium cursor-pointer whitespace-nowrap"
                          >
                            {isWall ? '-6 cm' : '-3 cm'}
                          </button>
                          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateConfig({
                                frontCoverWidthCm: config.widthCm,
                                frontCoverHeightCm: config.heightCm,
                              })
                            }
                            className="text-[#64748B] hover:text-[#18181B] font-medium cursor-pointer whitespace-nowrap"
                          >
                            Samakan Isi
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor="front-cover-w" className="text-xs text-[#52525B]">
                            Lebar Cover Depan
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              id="front-cover-w"
                              type="number"
                              min={minCoverW}
                              max={maxW}
                              step={0.5}
                              value={config.frontCoverWidthCm}
                              onChange={(e) => {
                                const val = Math.max(
                                  minCoverW,
                                  Math.min(maxW, Number(e.target.value) || minCoverW)
                                );
                                onUpdateConfig({ frontCoverWidthCm: val });
                              }}
                              className="w-16 px-2 py-0.5 text-right text-xs font-mono-num border border-[#E2E5EC] rounded-md focus:outline-none focus:border-[#18181B]"
                            />
                            <span className="text-xs text-[#64748B]">cm</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={minCoverW}
                          max={maxW}
                          step={0.5}
                          value={config.frontCoverWidthCm}
                          onChange={(e) =>
                            onUpdateConfig({ frontCoverWidthCm: Number(e.target.value) })
                          }
                          className="studio-slider"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor="front-cover-h" className="text-xs text-[#52525B]">
                            Tinggi Cover Depan
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              id="front-cover-h"
                              type="number"
                              min={minCoverH}
                              max={maxH}
                              step={0.5}
                              value={config.frontCoverHeightCm}
                              onChange={(e) => {
                                const val = Math.max(
                                  minCoverH,
                                  Math.min(maxH, Number(e.target.value) || minCoverH)
                                );
                                onUpdateConfig({ frontCoverHeightCm: val });
                              }}
                              className="w-16 px-2 py-0.5 text-right text-xs font-mono-num border border-[#E2E5EC] rounded-md focus:outline-none focus:border-[#18181B]"
                            />
                            <span className="text-xs text-[#64748B]">cm</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={minCoverH}
                          max={maxH}
                          step={0.5}
                          value={config.frontCoverHeightCm}
                          onChange={(e) =>
                            onUpdateConfig({ frontCoverHeightCm: Number(e.target.value) })
                          }
                          className="studio-slider"
                        />
                      </div>
                    </div>

                    {/* Cover Belakang (Lembar terakhir) */}
                    {config.sheetCount >= 2 ? (
                      <div className="pt-3 border-t border-[#ECEEF2] space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#18181B]">
                            Cover Belakang (Lbr {config.sheetCount})
                          </span>
                          <div className="flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateConfig({
                                  backCoverWidthCm: config.frontCoverWidthCm,
                                  backCoverHeightCm: config.frontCoverHeightCm,
                                })
                              }
                              className="text-[#1E3A8A] hover:text-[#1D4ED8] font-medium cursor-pointer whitespace-nowrap"
                            >
                              = Depan
                            </button>
                            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateConfig({
                                  backCoverWidthCm: config.widthCm,
                                  backCoverHeightCm: config.heightCm,
                                })
                              }
                              className="text-[#64748B] hover:text-[#18181B] font-medium cursor-pointer whitespace-nowrap"
                            >
                              Samakan Isi
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label htmlFor="back-cover-w" className="text-xs text-[#52525B]">
                              Lebar Cover Belakang
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                id="back-cover-w"
                                type="number"
                                min={minCoverW}
                                max={maxW}
                                step={0.5}
                                value={config.backCoverWidthCm}
                                onChange={(e) => {
                                  const val = Math.max(
                                    minCoverW,
                                    Math.min(maxW, Number(e.target.value) || minCoverW)
                                  );
                                  onUpdateConfig({ backCoverWidthCm: val });
                                }}
                                className="w-16 px-2 py-0.5 text-right text-xs font-mono-num border border-[#E2E5EC] rounded-md focus:outline-none focus:border-[#18181B]"
                              />
                              <span className="text-xs text-[#64748B]">cm</span>
                            </div>
                          </div>
                          <input
                            type="range"
                            min={minCoverW}
                            max={maxW}
                            step={0.5}
                            value={config.backCoverWidthCm}
                            onChange={(e) =>
                              onUpdateConfig({ backCoverWidthCm: Number(e.target.value) })
                            }
                            className="studio-slider"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label htmlFor="back-cover-h" className="text-xs text-[#52525B]">
                              Tinggi Cover Belakang
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                id="back-cover-h"
                                type="number"
                                min={minCoverH}
                                max={maxH}
                                step={0.5}
                                value={config.backCoverHeightCm}
                                onChange={(e) => {
                                  const val = Math.max(
                                    minCoverH,
                                    Math.min(maxH, Number(e.target.value) || minCoverH)
                                  );
                                  onUpdateConfig({ backCoverHeightCm: val });
                                }}
                                className="w-16 px-2 py-0.5 text-right text-xs font-mono-num border border-[#E2E5EC] rounded-md focus:outline-none focus:border-[#18181B]"
                              />
                              <span className="text-xs text-[#64748B]">cm</span>
                            </div>
                          </div>
                          <input
                            type="range"
                            min={minCoverH}
                            max={maxH}
                            step={0.5}
                            value={config.backCoverHeightCm}
                            onChange={(e) =>
                              onUpdateConfig({ backCoverHeightCm: Number(e.target.value) })
                            }
                            className="studio-slider"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#64748B]">
                        Tambahkan minimal 2 lembar untuk mengatur ukuran Cover Belakang terpisah.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {!isWall && config.bindingStyle !== 'wood-block' && (
                <div className="pt-2 border-t border-[#ECEEF2]">
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="stand-cm" className="text-xs font-medium text-[#52525B]">
                      Tinggi Ruang Dudukan Bawah
                    </label>
                    <span className="text-xs font-mono-num text-[#18181B]">
                      {config.standBaseCm.toFixed(1)} cm
                    </span>
                  </div>
                  <input
                    id="stand-cm"
                    type="range"
                    min={0.5}
                    max={4.5}
                    step={0.1}
                    value={config.standBaseCm}
                    onChange={(e) => onUpdateConfig({ standBaseCm: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>
              )}
            </section>

            <div className="h-px bg-[#ECEEF2]" />

            <section className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#52525B]">
                <span>Lembar Aktif ({activeSheetDims.categoryLabel})</span>
                <span className="font-mono-num font-medium text-[#18181B]">
                  {activeSheetDims.widthCm.toFixed(1)} × {activeSheetDims.heightCm.toFixed(1)} cm
                </span>
              </div>
              <div className="flex items-center justify-between text-[#52525B]">
                <span>Orientasi &amp; Rasio</span>
                <span className="font-mono-num text-[#18181B]">
                  {activeSheetDims.widthCm > activeSheetDims.heightCm
                    ? 'Lanskap'
                    : activeSheetDims.widthCm < activeSheetDims.heightCm
                      ? 'Potret'
                      : 'Persegi'}{' '}
                  · {ratio} : 1
                </span>
              </div>
              <div className="flex items-center justify-between text-[#52525B]">
                <span>Ukuran Cetak Aktif (300 DPI)</span>
                <span className="font-mono-num text-[#18181B]">
                  {pxW} × {pxH} px
                </span>
              </div>
              {config.customCoverSize && (
                <div className="flex items-center justify-between text-[#52525B]">
                  <span>Ringkasan Cover</span>
                  <span className="font-mono-num text-[#18181B]">
                    D {config.frontCoverWidthCm}×{config.frontCoverHeightCm}
                    {config.sheetCount >= 2
                      ? ` · B ${config.backCoverWidthCm}×${config.backCoverHeightCm} cm`
                      : ' cm'}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#52525B]">
                <span>Total Halaman Cetak</span>
                <span className="font-mono-num text-[#18181B]">
                  {config.sheetCount} lembar · {totalSides} sisi
                </span>
              </div>
            </section>
          </>
        )}

        {/* ================= TAB 2: GAMBAR / FILE ================= */}
        {activeTab === 'gambar' && (
          <>
            <section className="space-y-3">
              {/* Active Sheet Side Switcher (Depan A vs Belakang B) */}
              {isDouble && (
                <div className="space-y-2 pb-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#52525B]">
                      {getSheetTabLabel(activeSheetIndex, sheets.length, config.printSides)} · Pilih
                      Sisi
                    </span>
                    <button
                      type="button"
                      onClick={onSwapSheetSides}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A8A] hover:text-[#1D4ED8] cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      Tukar A ↔ B
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                    <button
                      type="button"
                      onClick={() => onSelectSide('front')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        activeSide === 'front'
                          ? 'bg-white text-[#18181B] shadow-xs'
                          : 'text-[#64748B] hover:text-[#18181B]'
                      }`}
                    >
                      {getSlotPageTag(activeSheetIndex, sheets.length, 'front', config.printSides)}{' '}
                      (Depan)
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSide('back')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        activeSide === 'back'
                          ? 'bg-white text-[#18181B] shadow-xs'
                          : 'text-[#64748B] hover:text-[#18181B]'
                      }`}
                    >
                      {getSlotPageTag(activeSheetIndex, sheets.length, 'back', config.printSides)}{' '}
                      (Belakang)
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[#18181B]">
                  {config.designMode === 'ready-artwork'
                    ? `File · Lbr ${activeSheetNumber} ${activeSide === 'front' ? 'Depan' : 'Belakang'}`
                    : `Foto · ${activePage.label}`}
                </h2>
                <button
                  type="button"
                  onClick={onResetPageImage}
                  className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#18181B] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>

              {config.designMode === 'ready-artwork' && (
                <p className="text-[11px] leading-relaxed text-[#52525B] bg-[#F8FAFC] border border-[#E4E6EB] rounded-lg px-3 py-2">
                  Mode tempel aktif: file desain Anda memenuhi 100% sisi ini tanpa tambahan teks
                  otomatis. Anda bisa memasang gambar berbeda di Sisi Depan (A) dan Sisi Belakang
                  (B) tiap lembar.
                </p>
              )}

              {/* Active Page Uploaded File Preview Card */}
              <div className="rounded-xl border border-[#E4E6EB] bg-white p-2.5 flex items-center gap-3">
                <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#F1F5F9] border border-[#ECEEF2] shrink-0">
                  <img
                    src={activePage.image.src}
                    alt={activePage.image.fileName || activePage.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold font-mono-num px-1.5 py-0.5 rounded bg-[#18181B] text-white shrink-0">
                      {getSlotPageTag(
                        activeSheetIndex,
                        sheets.length,
                        activeSide,
                        config.printSides
                      )}
                    </span>
                    <span
                      className={`text-[10px] font-semibold truncate ${
                        activePage.image.src.startsWith('data:')
                          ? 'text-emerald-700'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {activePage.image.src.startsWith('data:') ? 'File Terunggah' : 'Contoh Studio'}
                    </span>
                  </div>
                  <div
                    className="text-xs font-medium text-[#18181B] truncate mt-0.5"
                    title={activePage.image.fileName || activePage.label}
                  >
                    {activePage.image.fileName || activePage.label}
                  </div>
                  {activePage.image.naturalWidth && activePage.image.naturalHeight ? (
                    <div className="text-[10px] font-mono-num text-[#64748B]">
                      {activePage.image.naturalWidth} × {activePage.image.naturalHeight} px
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => singleFileInputRef.current?.click()}
                  className="px-2.5 py-1.5 text-[11px] font-medium text-[#18181B] bg-[#F8FAFC] border border-[#E2E5EC] rounded-lg hover:bg-[#F1F5F9] transition-colors shrink-0 cursor-pointer"
                >
                  Ganti
                </button>
              </div>

              {/* Drag-and-Drop Photo Upload */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                onClick={() => singleFileInputRef.current?.click()}
                className={`rounded-lg border border-dashed p-3.5 text-center cursor-pointer transition-colors ${
                  isDragOver
                    ? 'border-[#1E3A8A] bg-[#EFF6FF]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8]'
                }`}
              >
                <Upload className="w-4 h-4 mx-auto text-[#52525B] mb-1" />
                <div className="text-xs font-medium text-[#18181B]">
                  {config.designMode === 'ready-artwork'
                    ? `Unggah file untuk Hal ${activeSheetNumber}${isDouble ? (activeSide === 'front' ? 'A (Depan)' : 'B (Belakang)') : ''}`
                    : 'Klik atau seret 1 atau banyak foto ke sini'}
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  Seret banyak file sekaligus untuk membuka Preview Urutan Halaman
                </div>
                <input
                  ref={singleFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleSingleFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              {/* Batch upload & apply all */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => batchFileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#E2E5EC] rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Images className="w-3.5 h-3.5 text-[#52525B]" />
                  Upload Banyak
                </button>
                <input
                  ref={batchFileInputRef}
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
                <button
                  type="button"
                  onClick={onApplyImageToAll}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#E2E5EC] rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5 text-[#52525B]" />
                  Ke Semua Sisi
                </button>
              </div>

              {/* Per-Page Uploaded Files Preview Strip (Hal 1, Hal 2, ...) */}
              <div className="pt-1 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#18181B]">
                    Preview File per Halaman
                  </span>
                  <span className="text-[11px] font-mono-num text-[#64748B]">
                    {sheets.reduce((acc, s) => {
                      let c = acc;
                      if (s.front.image.src.startsWith('data:')) c += 1;
                      if (isDouble && s.back.image.src.startsWith('data:')) c += 1;
                      return c;
                    }, 0)}
                    /{totalSides} diunggah
                  </span>
                </div>

                <input
                  ref={slotFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    const target = pendingSlotRef.current;
                    if (file && target) {
                      onUploadFileToSlot(target.sheetIdx, target.side, file);
                    }
                    pendingSlotRef.current = null;
                    e.target.value = '';
                  }}
                />

                <div className="grid grid-cols-2 gap-2 max-h-[248px] overflow-y-auto studio-scroll pr-0.5">
                  {sheets.flatMap((sheet, idx) => {
                    const sidesToShow: SheetSide[] = isDouble ? ['front', 'back'] : ['front'];
                    return sidesToShow.map((side) => {
                      const face = side === 'front' ? sheet.front : sheet.back;
                      const isCurrent = idx === activeSheetIndex && side === activeSide;
                      const isUploaded = face.image.src.startsWith('data:');
                      const pageBadge = getSlotPageTag(
                        idx,
                        sheets.length,
                        side,
                        config.printSides
                      );
                      const shortName =
                        idx === 0 && side === 'front'
                          ? 'Cover Depan'
                          : sheets.length >= 2 && idx === sheets.length - 1 && side === 'back'
                            ? 'Cover Belakang'
                            : face.shortLabel;

                      return (
                        <div
                          key={`${sheet.id}-${side}`}
                          onClick={() => onSelectSheetAndSide(idx, side)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectSheetAndSide(idx, side);
                            }
                          }}
                          className={`group rounded-lg border overflow-hidden transition-all cursor-pointer text-left ${
                            isCurrent
                              ? 'border-[#18181B] ring-1 ring-[#18181B]/20 bg-[#F8FAFC]'
                              : 'border-[#E4E6EB] bg-white hover:border-[#94A3B8]'
                          }`}
                        >
                          <div className="relative aspect-[16/10] bg-[#F1F5F9] overflow-hidden">
                            <img
                              src={face.image.src}
                              alt={`${pageBadge} ${shortName}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9px] font-bold font-mono-num rounded bg-black/75 text-white">
                              {pageBadge}
                            </span>
                            {isUploaded && (
                              <span
                                title="File kustom terunggah"
                                className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs"
                              >
                                <CheckCircle2 className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                          <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold text-[#18181B] truncate">
                                {shortName}
                              </div>
                              <div className="text-[10px] text-[#64748B] truncate">
                                {isUploaded && face.image.fileName
                                  ? face.image.fileName
                                  : 'Default'}
                              </div>
                            </div>
                            <button
                              type="button"
                              title={`Upload file untuk ${pageBadge}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                pendingSlotRef.current = { sheetIdx: idx, side };
                                slotFileInputRef.current?.click();
                              }}
                              className="p-1 rounded border border-[#E2E5EC] text-[#52525B] hover:text-[#18181B] hover:bg-[#F1F5F9] shrink-0 cursor-pointer"
                            >
                              <Upload className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })}
                </div>
              </div>

              {/* Built-in Gallery Samples */}
              <div>
                <div className="text-[11px] font-medium text-[#64748B] mb-2">
                  Atau pilih foto contoh studio
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {SAMPLE_PHOTOS.map((sample) => {
                    const selected = activePage.image.src === sample.src;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() =>
                          onUpdatePageImage({
                            src: sample.src,
                            fileName: sample.label,
                            naturalWidth: undefined,
                            naturalHeight: undefined,
                            offsetX: 0,
                            offsetY: 0,
                            zoom: 1,
                            rotation: 0,
                          })
                        }
                        title={sample.label}
                        className={`relative aspect-[4/3] rounded-md overflow-hidden border transition-all cursor-pointer ${
                          selected
                            ? 'border-[#18181B] ring-2 ring-[#18181B]/20'
                            : 'border-[#E2E5EC] hover:border-[#94A3B8]'
                        }`}
                      >
                        <img
                          src={sample.src}
                          alt={sample.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <div className="h-px bg-[#ECEEF2]" />

            {/* Crop, Zoom, Position & Rotation */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[#18181B]">Posisi &amp; Skala Foto</h2>
                <div className="flex items-center gap-1 p-0.5 bg-[#F2F4F7] rounded-md">
                  {(['cover', 'contain'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdatePageImage({ fit: mode })}
                      className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        activePage.image.fit === mode
                          ? 'bg-white text-[#18181B] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#18181B]'
                      }`}
                    >
                      {mode === 'cover' ? 'Isi Penuh' : 'Pas Utuh'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-[#52525B]">Zoom / Skala</span>
                  <span className="font-mono-num text-[#18181B]">
                    {Math.round(activePage.image.zoom * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.02}
                  value={activePage.image.zoom}
                  onChange={(e) => onUpdatePageImage({ zoom: Number(e.target.value) })}
                  className="studio-slider"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#52525B]">Geser X</span>
                    <span className="font-mono-num text-[#18181B]">
                      {activePage.image.offsetX}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    step={1}
                    value={activePage.image.offsetX}
                    onChange={(e) => onUpdatePageImage({ offsetX: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#52525B]">Geser Y</span>
                    <span className="font-mono-num text-[#18181B]">
                      {activePage.image.offsetY}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    step={1}
                    value={activePage.image.offsetY}
                    onChange={(e) => onUpdatePageImage({ offsetY: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#52525B]">Rotasi</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-[#18181B]">
                      {activePage.image.rotation}°
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePageImage({
                          rotation: ((activePage.image.rotation + 90 + 180) % 360) - 180,
                        })
                      }
                      title="Putar 90 derajat"
                      className="p-1 rounded border border-[#E2E5EC] hover:bg-[#F8FAFC] text-[#3F3F46] cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdatePageImage({ flipX: !activePage.image.flipX })}
                      title="Cermin horizontal"
                      className={`p-1 rounded border cursor-pointer transition-colors ${
                        activePage.image.flipX
                          ? 'border-[#18181B] bg-[#18181B] text-white'
                          : 'border-[#E2E5EC] hover:bg-[#F8FAFC] text-[#3F3F46]'
                      }`}
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={activePage.image.rotation}
                  onChange={(e) => onUpdatePageImage({ rotation: Number(e.target.value) })}
                  className="studio-slider"
                />
              </div>
            </section>

            <div className="h-px bg-[#ECEEF2]" />

            <section className="space-y-4">
              <h2 className="text-[13px] font-semibold text-[#18181B]">
                {config.designMode === 'ready-artwork'
                  ? 'Penyesuaian Warna File'
                  : 'Bingkai & Proporsi Area Foto'}
              </h2>

              {config.designMode === 'builder' && config.layout !== 'full-bleed' && (
                <>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-[#52525B]">Proporsi Foto vs Kalender</span>
                      <span className="font-mono-num text-[#18181B]">{config.photoRatio}%</span>
                    </div>
                    <input
                      type="range"
                      min={38}
                      max={72}
                      step={1}
                      value={config.photoRatio}
                      onChange={(e) => onUpdateConfig({ photoRatio: Number(e.target.value) })}
                      className="studio-slider"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-[#52525B]">Margin Foto</span>
                        <span className="font-mono-num text-[#18181B]">
                          {config.photoPaddingMm} mm
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={12}
                        step={1}
                        value={config.photoPaddingMm}
                        onChange={(e) =>
                          onUpdateConfig({ photoPaddingMm: Number(e.target.value) })
                        }
                        className="studio-slider"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-[#52525B]">Sudut Foto</span>
                        <span className="font-mono-num text-[#18181B]">
                          {config.photoRadiusPx} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={18}
                        step={2}
                        value={config.photoRadiusPx}
                        onChange={(e) => onUpdateConfig({ photoRadiusPx: Number(e.target.value) })}
                        className="studio-slider"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <div className="text-xs text-[#52525B] mb-2">Filter Warna Foto</div>
                <div className="grid grid-cols-5 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                  {FILTER_PRESETS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onUpdatePageImage({ filterPreset: f.id })}
                      className={`py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer truncate ${
                        activePage.image.filterPreset === f.id
                          ? 'bg-white text-[#18181B] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#18181B]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#52525B]">Kecerahan</span>
                    <span className="font-mono-num text-[#18181B]">
                      {activePage.image.brightness}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    step={1}
                    value={activePage.image.brightness}
                    onChange={(e) => onUpdatePageImage({ brightness: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#52525B]">Kontras</span>
                    <span className="font-mono-num text-[#18181B]">
                      {activePage.image.contrast}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    step={1}
                    value={activePage.image.contrast}
                    onChange={(e) => onUpdatePageImage({ contrast: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#52525B]">Saturasi</span>
                    <span className="font-mono-num text-[#18181B]">
                      {activePage.image.saturation}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={160}
                    step={1}
                    value={activePage.image.saturation}
                    onChange={(e) => onUpdatePageImage({ saturation: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {/* ================= TAB 3: DESAIN ================= */}
        {activeTab === 'desain' && (
          <>
            {config.designMode === 'ready-artwork' ? (
              <section className="space-y-4">
                <div className="rounded-lg border border-[#E4E6EB] bg-[#F8FAFC] p-4 space-y-2.5">
                  <h2 className="text-[13px] font-semibold text-[#18181B]">
                    Mode Tempel File Sendiri Aktif
                  </h2>
                  <p className="text-xs text-[#52525B] leading-relaxed">
                    Tata letak dan tanggal otomatis dinonaktifkan karena Anda menggunakan file desain
                    kalender jadi. Anda tetap dapat mengatur teks brand pada dudukan bawah di bawah
                    ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ designMode: 'builder' })}
                    className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-[#D4D7DF] rounded-md hover:bg-[#F2F4F7] transition-colors cursor-pointer"
                  >
                    Beralih ke Mode Buat Desain
                  </button>
                </div>

                <div>
                  <label htmlFor="brand-footer-ready" className="block text-xs text-[#52525B] mb-1">
                    Teks Brand pada Dudukan Bawah (Opsional)
                  </label>
                  <input
                    id="brand-footer-ready"
                    type="text"
                    value={config.brandFooter}
                    onChange={(e) => onUpdateConfig({ brandFooter: e.target.value })}
                    placeholder="Kosongkan jika dudukan polos"
                    className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                  />
                </div>
              </section>
            ) : (
              <>
                <section className="space-y-3">
                  <h2 className="text-[13px] font-semibold text-[#18181B]">
                    Isi Sisi Ini · Lbr {activeSheetNumber}{' '}
                    {activeSide === 'front' ? 'Depan (A)' : 'Belakang (B)'}
                  </h2>
                  <div>
                    <label htmlFor="page-role" className="block text-xs text-[#52525B] mb-1.5">
                      Bulan / Jenis Halaman
                    </label>
                    <select
                      id="page-role"
                      value={activePage.monthIndex}
                      onChange={(e) => onUpdatePageRole(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                    >
                      {PAGE_ROLE_OPTIONS.map((opt) => (
                        <option key={opt.monthIndex} value={opt.monthIndex}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </section>

                <div className="h-px bg-[#ECEEF2]" />

                <section>
                  <h2 className="text-[13px] font-semibold text-[#18181B] mb-3">
                    Tata Letak Halaman
                  </h2>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'split-left', label: 'Foto Kiri' },
                        { id: 'split-right', label: 'Foto Kanan' },
                        { id: 'top-photo', label: 'Foto Atas' },
                        { id: 'full-bleed', label: 'Foto Penuh' },
                      ] as Array<{ id: LayoutMode; label: string }>
                    ).map((item) => {
                      const active = config.layout === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onUpdateConfig({ layout: item.id })}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#18181B] bg-[#F8FAFC] text-[#18181B]'
                              : 'border-[#E4E6EB] bg-white text-[#52525B] hover:border-[#CBD5E1]'
                          }`}
                        >
                          <div className="w-7 h-5 rounded-[3px] border border-current/40 overflow-hidden shrink-0 flex">
                            {item.id === 'split-left' && (
                              <>
                                <div className="w-1/2 h-full bg-current/25" />
                                <div className="w-1/2 h-full" />
                              </>
                            )}
                            {item.id === 'split-right' && (
                              <>
                                <div className="w-1/2 h-full" />
                                <div className="w-1/2 h-full bg-current/25" />
                              </>
                            )}
                            {item.id === 'top-photo' && (
                              <div className="w-full h-full flex flex-col">
                                <div className="h-3/5 w-full bg-current/25" />
                                <div className="h-2/5 w-full" />
                              </div>
                            )}
                            {item.id === 'full-bleed' && (
                              <div className="w-full h-full bg-current/25" />
                            )}
                          </div>
                          <span className="text-xs font-medium whitespace-nowrap">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <div className="h-px bg-[#ECEEF2]" />

                <section className="space-y-4">
                  <h2 className="text-[13px] font-semibold text-[#18181B]">
                    Tipografi &amp; Tanggal
                  </h2>

                  <div>
                    <div className="text-xs text-[#52525B] mb-2">Gaya Tipografi</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'modern', label: 'Modern', cls: '' },
                          { id: 'editorial', label: 'Editorial', cls: 'font-editorial' },
                          { id: 'mono', label: 'Teknis', cls: 'font-mono-num' },
                        ] as Array<{ id: FontStyle; label: string; cls: string }>
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onUpdateConfig({ fontStyle: f.id })}
                          className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${f.cls} ${
                            config.fontStyle === f.id
                              ? 'border-[#18181B] bg-[#F8FAFC] text-[#18181B]'
                              : 'border-[#E4E6EB] text-[#52525B] hover:border-[#CBD5E1]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cal-year" className="block text-xs text-[#52525B] mb-1.5">
                        Tahun Kalender
                      </label>
                      <select
                        id="cal-year"
                        value={config.year}
                        onChange={(e) => onUpdateConfig({ year: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-xs font-mono-num bg-white border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                      >
                        {[2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="text-xs text-[#52525B] mb-1.5">Awal Pekan</div>
                      <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                        <button
                          type="button"
                          onClick={() => onUpdateConfig({ startOnMonday: false })}
                          className={`py-1 text-xs font-medium rounded-md cursor-pointer ${
                            !config.startOnMonday
                              ? 'bg-white text-[#18181B] shadow-2xs'
                              : 'text-[#64748B]'
                          }`}
                        >
                          Min
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateConfig({ startOnMonday: true })}
                          className={`py-1 text-xs font-medium rounded-md cursor-pointer ${
                            config.startOnMonday
                              ? 'bg-white text-[#18181B] shadow-2xs'
                              : 'text-[#64748B]'
                          }`}
                        >
                          Sen
                        </button>
                      </div>
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                    <span className="text-xs text-[#3F3F46]">
                      Tandai Hari Libur Nasional Indonesia
                    </span>
                    <input
                      type="checkbox"
                      checked={config.showHolidays}
                      onChange={(e) => onUpdateConfig({ showHolidays: e.target.checked })}
                      className="w-4 h-4 accent-[#18181B] rounded cursor-pointer"
                    />
                  </label>

                  <div>
                    <div className="text-xs text-[#52525B] mb-2">
                      Warna Aksen Tanggal &amp; Nomor Bulan
                    </div>
                    <div className="flex items-center gap-2.5">
                      {ACCENT_COLORS.map((swatch) => {
                        const active = config.accentColor === swatch.hex;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            title={swatch.label}
                            onClick={() => onUpdateConfig({ accentColor: swatch.hex })}
                            className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                              active
                                ? 'ring-2 ring-offset-2 ring-[#18181B] scale-105'
                                : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </section>

                <div className="h-px bg-[#ECEEF2]" />

                <section className="space-y-3">
                  <h2 className="text-[13px] font-semibold text-[#18181B]">
                    Teks &amp; Identitas Brand
                  </h2>

                  {activePage.monthIndex === -1 ? (
                    <>
                      <div>
                        <label htmlFor="cover-title" className="block text-xs text-[#52525B] mb-1">
                          Judul Sampul
                        </label>
                        <input
                          id="cover-title"
                          type="text"
                          value={config.coverTitle}
                          onChange={(e) => onUpdateConfig({ coverTitle: e.target.value })}
                          placeholder="Kalender Meja 2027"
                          className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                        />
                      </div>
                      <div>
                        <label htmlFor="cover-sub" className="block text-xs text-[#52525B] mb-1">
                          Subjudul Sampul
                        </label>
                        <input
                          id="cover-sub"
                          type="text"
                          value={config.coverSubtitle}
                          onChange={(e) => onUpdateConfig({ coverSubtitle: e.target.value })}
                          placeholder="Edisi Studio"
                          className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                        />
                      </div>
                    </>
                  ) : (
                    <div>
                      <label htmlFor="page-caption" className="block text-xs text-[#52525B] mb-1">
                        Catatan Bawah · {activePage.label}
                      </label>
                      <input
                        id="page-caption"
                        type="text"
                        value={activePage.caption}
                        onChange={(e) => onUpdatePageCaption(e.target.value)}
                        placeholder="Kutipan atau catatan sisi ini"
                        className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="brand-footer" className="block text-xs text-[#52525B] mb-1">
                      Teks Brand pada Dudukan Bawah
                    </label>
                    <input
                      id="brand-footer"
                      type="text"
                      value={config.brandFooter}
                      onChange={(e) => onUpdateConfig({ brandFooter: e.target.value })}
                      placeholder="Nama Perusahaan / Studio Anda"
                      className="w-full px-3 py-2 text-xs border border-[#E2E5EC] rounded-lg focus:outline-none focus:border-[#18181B]"
                    />
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {/* ================= TAB 4: FISIK ================= */}
        {activeTab === 'fisik' && (
          <>
            {isWall ? (
              <>
                <section>
                  <h2 className="text-[13px] font-semibold text-[#18181B] mb-3">
                    Model Jilid &amp; Gantungan Dinding
                  </h2>
                  <div className="space-y-2">
                    {(
                      [
                        {
                          id: 'spiral-hanger',
                          label: 'Ring Spiral & Gantungan Kawat',
                          desc: 'Ring kawat ganda dengan lengkung kawat gantung di tengah atas',
                        },
                        {
                          id: 'klep-seng',
                          label: 'Klep Seng / Klem Kaleng',
                          desc: 'Jepitan plat logam klasik sepanjang tepi atas dengan pengait paku',
                        },
                        {
                          id: 'mata-ayam',
                          label: 'Lubang Paku / Mata Ayam',
                          desc: 'Cincin logam mata ayam di tengah atas, cocok untuk poster/lembar',
                        },
                      ] as Array<{ id: WallBindingStyle; label: string; desc: string }>
                    ).map((b) => {
                      const active = config.wallBindingStyle === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onUpdateConfig({ wallBindingStyle: b.id })}
                          className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#18181B] bg-[#F8FAFC]'
                              : 'border-[#E4E6EB] bg-white hover:border-[#CBD5E1]'
                          }`}
                        >
                          <div className="text-xs font-semibold text-[#18181B]">{b.label}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">{b.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <div className="h-px bg-[#ECEEF2]" />

                <section>
                  <div className="flex items-center justify-between mb-2.5">
                    <h2 className="text-[13px] font-semibold text-[#18181B]">
                      {config.wallBindingStyle === 'klep-seng'
                        ? 'Warna Klep Seng'
                        : config.wallBindingStyle === 'mata-ayam'
                          ? 'Warna Ring Mata Ayam'
                          : 'Warna Ring Spiral & Gantungan'}
                    </h2>
                    <span className="text-xs text-[#64748B]">
                      {WIRE_COLORS.find((w) => w.id === config.wireColorId)?.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {WIRE_COLORS.map((swatch) => {
                      const active = config.wireColorId === swatch.id;
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          title={swatch.label}
                          onClick={() => onUpdateConfig({ wireColorId: swatch.id })}
                          className={`w-8 h-8 rounded-full border transition-transform cursor-pointer ${
                            active
                              ? 'ring-2 ring-offset-2 ring-[#18181B] scale-105'
                              : 'border-black/15 hover:scale-105'
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${swatch.secondaryHex ?? swatch.hex} 0%, ${swatch.hex} 100%)`,
                          }}
                        />
                      );
                    })}
                  </div>
                </section>
              </>
            ) : (
              <>
                <section>
                  <h2 className="text-[13px] font-semibold text-[#18181B] mb-3">
                    Model Jilid &amp; Dudukan
                  </h2>
                  <div className="space-y-2">
                    {(
                      [
                        {
                          id: 'wire-o',
                          label: 'Ring Kawat Ganda (Wire-O)',
                          desc: 'Dudukan segitiga hardboard dengan ring spiral atas',
                        },
                        {
                          id: 'wood-block',
                          label: 'Dudukan Blok Kayu',
                          desc: 'Kartu kalender lepas disisipkan pada alas kayu solid',
                        },
                        {
                          id: 'tent-fold',
                          label: 'Lipat Segitiga (Tanpa Ring)',
                          desc: 'Permukaan bersih tanpa lubang spiral di tepi atas',
                        },
                      ] as Array<{ id: BindingStyle; label: string; desc: string }>
                    ).map((b) => {
                      const active = config.bindingStyle === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onUpdateConfig({ bindingStyle: b.id })}
                          className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#18181B] bg-[#F8FAFC]'
                              : 'border-[#E4E6EB] bg-white hover:border-[#CBD5E1]'
                          }`}
                        >
                          <div className="text-xs font-semibold text-[#18181B]">{b.label}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">{b.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {config.bindingStyle === 'wire-o' && (
                  <>
                    <div className="h-px bg-[#ECEEF2]" />
                    <section>
                      <div className="flex items-center justify-between mb-2.5">
                        <h2 className="text-[13px] font-semibold text-[#18181B]">
                          Warna Ring Kawat
                        </h2>
                        <span className="text-xs text-[#64748B]">
                          {WIRE_COLORS.find((w) => w.id === config.wireColorId)?.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        {WIRE_COLORS.map((swatch) => {
                          const active = config.wireColorId === swatch.id;
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              title={swatch.label}
                              onClick={() => onUpdateConfig({ wireColorId: swatch.id })}
                              className={`w-8 h-8 rounded-full border transition-transform cursor-pointer ${
                                active
                                  ? 'ring-2 ring-offset-2 ring-[#18181B] scale-105'
                                  : 'border-black/15 hover:scale-105'
                              }`}
                              style={{
                                background: `linear-gradient(135deg, ${swatch.secondaryHex ?? swatch.hex} 0%, ${swatch.hex} 100%)`,
                              }}
                            />
                          );
                        })}
                      </div>
                    </section>
                  </>
                )}

                <div className="h-px bg-[#ECEEF2]" />

                <section>
                  <div className="flex items-center justify-between mb-2.5">
                    <h2 className="text-[13px] font-semibold text-[#18181B]">
                      {config.bindingStyle === 'wood-block'
                        ? 'Warna Blok Kayu'
                        : 'Material Dudukan Hardboard'}
                    </h2>
                    <span className="text-xs text-[#64748B]">
                      {STAND_COLORS.find((s) => s.id === config.standColorId)?.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-2">
                    {STAND_COLORS.map((swatch) => {
                      const active = config.standColorId === swatch.id;
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          title={swatch.label}
                          onClick={() => onUpdateConfig({ standColorId: swatch.id })}
                          className={`h-8 rounded-md border transition-transform cursor-pointer ${
                            active
                              ? 'ring-2 ring-offset-2 ring-[#18181B] scale-105'
                              : 'border-black/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            <div className="h-px bg-[#ECEEF2]" />

            <section>
              <h2 className="text-[13px] font-semibold text-[#18181B] mb-2.5">
                Warna &amp; Bahan Kertas
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {PAPER_THEMES.map((theme) => {
                  const active = config.paperThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onUpdateConfig({ paperThemeId: theme.id })}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#18181B] bg-[#F8FAFC]'
                          : 'border-[#E4E6EB] bg-white hover:border-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: theme.surface }}
                      />
                      <span className="text-xs font-medium text-[#18181B] truncate">
                        {theme.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
