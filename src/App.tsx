import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Download,
  FileImage,
  Ruler,
  Square,
} from 'lucide-react';
import { Calendar3DViewer, type Calendar3DViewerHandle } from './components/Calendar3DViewer';
import { CalendarMockup } from './components/CalendarMockup';
import { InspectorPanel } from './components/InspectorPanel';
import { OverviewGrid } from './components/OverviewGrid';
import { PrintSpecSheet } from './components/PrintSpecSheet';
import {
  cmToPx300Dpi,
  createInitialSheets,
  getSheetDimensions,
  INITIAL_CONFIG,
  PAGE_ROLE_OPTIONS,
  resizeSheetsPreservingEdits,
  SAMPLE_PHOTOS,
  STUDIO_BACKDROPS,
} from './data/calendarData';
import type {
  CalendarConfig,
  CalendarSheet,
  CameraAngle,
  ImageAdjustments,
  InspectorTab,
  PageConfig,
  PrintSides,
  SheetSide,
  SizePreset,
  WorkspaceView,
} from './types/calendar';
import {
  exportFlatPrintPng,
  exportStudioMockupPng,
  triggerDataUrlDownload,
} from './utils/exportMockup';

const CAMERA_ANGLES_3D: Array<{ id: CameraAngle; label: string }> = [
  { id: 'front', label: 'Depan' },
  { id: 'left-34', label: '3/4 Kiri' },
  { id: 'right-34', label: '3/4 Kanan' },
  { id: 'back', label: 'Belakang' },
  { id: 'top', label: 'Atas' },
];

const CAMERA_ANGLES_2D: Array<{ id: CameraAngle; label: string }> = [
  { id: 'front', label: 'Depan' },
  { id: 'left-34', label: '3/4 Kiri' },
  { id: 'right-34', label: '3/4 Kanan' },
  { id: 'flat', label: 'Datar' },
];

export default function App() {
  const [config, setConfig] = useState<CalendarConfig>(INITIAL_CONFIG);
  const [sheets, setSheets] = useState<CalendarSheet[]>(() =>
    createInitialSheets(INITIAL_CONFIG.sheetCount, INITIAL_CONFIG.printSides)
  );
  const [activeSheetIndex, setActiveSheetIndex] = useState<number>(0);
  const [activeSide, setActiveSide] = useState<SheetSide>('front');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('ukuran');
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('studio');
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const viewer3dRef = useRef<Calendar3DViewerHandle | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const safeSheetIdx = Math.min(activeSheetIndex, Math.max(0, sheets.length - 1));
  const activeSheet = sheets[safeSheetIdx] ?? sheets[0];
  const isDouble = config.printSides === 'double';
  const effectiveSide: SheetSide = isDouble ? activeSide : 'front';
  const activePage: PageConfig =
    effectiveSide === 'front' ? activeSheet.front : activeSheet.back;

  const prevSheetIdx = (safeSheetIdx - 1 + sheets.length) % sheets.length;
  const nextSheetIdx = (safeSheetIdx + 1) % sheets.length;
  const prevSheet = sheets[prevSheetIdx] ?? activeSheet;
  const nextSheet = sheets[nextSheetIdx] ?? activeSheet;

  // Determine which pages & physical sheet indices sit on the Front vs Back inclines of the 3D calendar
  const frontDisplaySheetIdx = effectiveSide === 'front' ? safeSheetIdx : nextSheetIdx;
  const backDisplaySheetIdx =
    effectiveSide === 'back' ? safeSheetIdx : sheets.length === 1 ? safeSheetIdx : prevSheetIdx;

  const frontDisplayPage: PageConfig =
    effectiveSide === 'front' ? activeSheet.front : nextSheet.front;
  const backDisplayPage: PageConfig | null = !isDouble
    ? null
    : effectiveSide === 'back'
      ? activeSheet.back
      : sheets.length === 1
        ? activeSheet.back
        : prevSheet.back;

  const activeSheetDims = getSheetDimensions(config, safeSheetIdx, sheets.length);
  const frontDisplayDims = getSheetDimensions(config, frontDisplaySheetIdx, sheets.length);
  const backDisplayDims = getSheetDimensions(config, backDisplaySheetIdx, sheets.length);

  const backdrop = useMemo(
    () => STUDIO_BACKDROPS.find((b) => b.id === config.backdropId) ?? STUDIO_BACKDROPS[0],
    [config.backdropId]
  );

  const handleUpdateConfig = useCallback((patch: Partial<CalendarConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectCameraAngle = useCallback((angle: CameraAngle) => {
    setConfig((prev) => ({ ...prev, cameraAngle: angle }));
    viewer3dRef.current?.setCameraPreset(angle);
  }, []);

  const handleSelectSide = useCallback(
    (side: SheetSide) => {
      if (!isDouble && side === 'back') return;
      setActiveSide(side);
      if (config.previewMode === '3d' && workspaceView === 'studio') {
        const targetAngle: CameraAngle = side === 'back' ? 'back' : 'left-34';
        setConfig((prev) => ({ ...prev, cameraAngle: targetAngle }));
        viewer3dRef.current?.setCameraPreset(targetAngle);
      }
    },
    [config.previewMode, isDouble, workspaceView]
  );

  const handleChangeSheetCount = useCallback(
    (count: number) => {
      const clamped = Math.max(1, Math.min(16, Math.round(count)));
      setConfig((prev) => ({ ...prev, sheetCount: clamped }));
      setSheets((prev) => resizeSheetsPreservingEdits(prev, clamped, config.printSides));
      setActiveSheetIndex((prevIdx) => Math.min(prevIdx, clamped - 1));
    },
    [config.printSides]
  );

  const handleChangePrintSides = useCallback(
    (sides: PrintSides) => {
      setConfig((prev) => ({ ...prev, printSides: sides }));
      if (sides === 'single') {
        setActiveSide('front');
        if (config.cameraAngle === 'back') {
          setConfig((prev) => ({ ...prev, cameraAngle: 'left-34' }));
          viewer3dRef.current?.setCameraPreset('left-34');
        }
        showNotice('Mode 1 Sisi aktif (sisi belakang kertas polos).');
      } else {
        showNotice('Mode 2 Sisi (Bolak-Balik) aktif. Tiap sisi dapat diisi gambar berbeda.');
      }
    },
    [config.cameraAngle, showNotice]
  );

  const handleSelectPreset = useCallback((preset: SizePreset) => {
    setConfig((prev) => ({
      ...prev,
      presetId: preset.id,
      widthCm: preset.widthCm,
      heightCm: preset.heightCm,
      standBaseCm: preset.standBaseCm,
      layout: preset.recommendedLayout,
      ...(prev.customCoverSize
        ? {}
        : {
            frontCoverWidthCm: preset.widthCm,
            frontCoverHeightCm: Math.max(6, Number((preset.heightCm - 3).toFixed(1))),
            backCoverWidthCm: preset.widthCm,
            backCoverHeightCm: preset.heightCm,
          }),
    }));
  }, []);

  const handleSwapOrientation = useCallback(() => {
    setConfig((prev) => {
      const nextW = prev.heightCm;
      const nextH = prev.widthCm;
      const nextLayout =
        nextW < nextH
          ? prev.layout === 'split-left' || prev.layout === 'split-right'
            ? 'top-photo'
            : prev.layout
          : prev.layout === 'top-photo'
            ? 'split-left'
            : prev.layout;
      return {
        ...prev,
        presetId: 'custom',
        widthCm: nextW,
        heightCm: nextH,
        layout: nextLayout,
      };
    });
  }, []);

  const handleUpdatePageImage = useCallback(
    (patch: Partial<ImageAdjustments>) => {
      setSheets((prev) =>
        prev.map((sheet, idx) => {
          if (idx !== safeSheetIdx) return sheet;
          const target = sheet[effectiveSide];
          return {
            ...sheet,
            [effectiveSide]: {
              ...target,
              image: { ...target.image, ...patch },
            },
          };
        })
      );
    },
    [effectiveSide, safeSheetIdx]
  );

  const handleResetPageImage = useCallback(() => {
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== safeSheetIdx) return sheet;
        const target = sheet[effectiveSide];
        const fallbackSrc =
          target.image.src || SAMPLE_PHOTOS[idx % SAMPLE_PHOTOS.length].src;
        return {
          ...sheet,
          [effectiveSide]: {
            ...target,
            image: {
              src: fallbackSrc,
              fileName: target.image.fileName,
              fit: 'cover',
              zoom: 1,
              offsetX: 0,
              offsetY: 0,
              rotation: 0,
              flipX: false,
              brightness: 100,
              contrast: 100,
              saturation: 100,
              filterPreset: 'none',
            },
          },
        };
      })
    );
    showNotice('Penyesuaian posisi, skala, dan warna gambar telah direset.');
  }, [effectiveSide, safeSheetIdx, showNotice]);

  const handleApplyImageToAll = useCallback(() => {
    const sourceImage = activePage.image;
    setSheets((prev) =>
      prev.map((sheet) => ({
        ...sheet,
        front: { ...sheet.front, image: { ...sourceImage } },
        back: { ...sheet.back, image: { ...sourceImage } },
      }))
    );
    showNotice(
      `Gambar dari Lembar ${activeSheet.sheetNumber} (${effectiveSide === 'front' ? 'Depan' : 'Belakang'}) diterapkan ke semua sisi.`
    );
  }, [activePage.image, activeSheet.sheetNumber, effectiveSide, showNotice]);

  const handleSwapSheetSides = useCallback(() => {
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== safeSheetIdx) return sheet;
        return {
          ...sheet,
          front: { ...sheet.front, image: { ...sheet.back.image } },
          back: { ...sheet.back, image: { ...sheet.front.image } },
        };
      })
    );
    showNotice(`Gambar Sisi Depan (A) dan Belakang (B) pada Lembar ${activeSheet.sheetNumber} ditukar.`);
  }, [activeSheet.sheetNumber, safeSheetIdx, showNotice]);

  const handleUpdatePageCaption = useCallback(
    (caption: string) => {
      setSheets((prev) =>
        prev.map((sheet, idx) => {
          if (idx !== safeSheetIdx) return sheet;
          return {
            ...sheet,
            [effectiveSide]: { ...sheet[effectiveSide], caption },
          };
        })
      );
    },
    [effectiveSide, safeSheetIdx]
  );

  const handleUpdatePageRole = useCallback(
    (monthIndex: number) => {
      const opt = PAGE_ROLE_OPTIONS.find((o) => o.monthIndex === monthIndex);
      if (!opt) return;
      setSheets((prev) =>
        prev.map((sheet, idx) => {
          if (idx !== safeSheetIdx) return sheet;
          return {
            ...sheet,
            [effectiveSide]: {
              ...sheet[effectiveSide],
              monthIndex: opt.monthIndex,
              label: opt.label,
              shortLabel: opt.shortLabel,
            },
          };
        })
      );
    },
    [effectiveSide, safeSheetIdx]
  );

  const handleBatchUploadPhotos = useCallback(
    (fileList: FileList) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) return;

      Promise.all(
        files.map(
          (file) =>
            new Promise<{ src: string; fileName: string }>((resolve) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  src: typeof reader.result === 'string' ? reader.result : '',
                  fileName: file.name,
                });
              reader.onerror = () => resolve({ src: '', fileName: file.name });
              reader.readAsDataURL(file);
            })
        )
      ).then((loaded) => {
        const valid = loaded.filter((item) => Boolean(item.src));
        if (valid.length === 0) return;

        setSheets((prev) => {
          // Build flat slot sequence starting from activeSheetIndex & effectiveSide
          const slots: Array<{ sheetIdx: number; side: SheetSide }> = [];
          for (let i = safeSheetIdx; i < prev.length; i++) {
            if (i === safeSheetIdx && effectiveSide === 'back' && isDouble) {
              slots.push({ sheetIdx: i, side: 'back' });
            } else {
              slots.push({ sheetIdx: i, side: 'front' });
              if (isDouble) slots.push({ sheetIdx: i, side: 'back' });
            }
          }

          const next = prev.map((s) => ({
            ...s,
            front: { ...s.front, image: { ...s.front.image } },
            back: { ...s.back, image: { ...s.back.image } },
          }));

          const count = Math.min(valid.length, slots.length);
          for (let k = 0; k < count; k++) {
            const { sheetIdx, side } = slots[k];
            next[sheetIdx][side].image = {
              ...next[sheetIdx][side].image,
              src: valid[k].src,
              fileName: valid[k].fileName,
              offsetX: 0,
              offsetY: 0,
              zoom: 1,
              rotation: 0,
            };
          }
          return next;
        });

        showNotice(`${valid.length} file gambar berhasil dipasang berurutan ke sisi kalender.`);
      });
    },
    [effectiveSide, isDouble, safeSheetIdx, showNotice]
  );

  // Flip physically to another sheet with 3D double-sided curved flip animation
  const handleSelectSheetWithFlip = useCallback(
    (nextIdx: number, forcedDir?: 1 | -1) => {
      if (nextIdx < 0 || nextIdx >= sheets.length) return;
      if (nextIdx === safeSheetIdx && effectiveSide === 'front') return;

      const dir: 1 | -1 = forcedDir ?? (nextIdx >= safeSheetIdx ? 1 : -1);

      if (config.previewMode === '3d' && workspaceView === 'studio') {
        const flipSheetIdx = dir === 1 ? safeSheetIdx : nextIdx;
        const sheetToAnimate = sheets[flipSheetIdx];
        if (sheetToAnimate) {
          const flipDims = getSheetDimensions(config, flipSheetIdx, sheets.length);
          viewer3dRef.current?.triggerFlip(
            dir,
            sheetToAnimate.front,
            isDouble ? sheetToAnimate.back : null,
            flipDims
          );
        }
      }
      setActiveSheetIndex(nextIdx);
      setActiveSide('front');
    },
    [config, effectiveSide, isDouble, safeSheetIdx, sheets, workspaceView]
  );

  const handleStepSheet = useCallback(
    (delta: 1 | -1) => {
      if (sheets.length <= 1) {
        if (isDouble) {
          handleSelectSide(effectiveSide === 'front' ? 'back' : 'front');
        }
        return;
      }
      const nextIdx = (safeSheetIdx + delta + sheets.length) % sheets.length;
      handleSelectSheetWithFlip(nextIdx, delta);
    },
    [effectiveSide, handleSelectSheetWithFlip, handleSelectSide, isDouble, safeSheetIdx, sheets.length]
  );

  const handleExportMockup = useCallback(
    async (
      targetPage: PageConfig = activePage,
      dimsOverride: { widthCm: number; heightCm: number } = activeSheetDims
    ) => {
      if (isExporting) return;
      setIsExporting(true);
      try {
        if (
          workspaceView === 'studio' &&
          config.previewMode === '3d' &&
          targetPage.id === activePage.id &&
          viewer3dRef.current
        ) {
          const dataUrl = viewer3dRef.current.capturePng();
          if (dataUrl) {
            const slug = targetPage.shortLabel.toLowerCase().replace(/\s+/g, '-');
            triggerDataUrlDownload(
              dataUrl,
              `kalameja-3d-${dimsOverride.widthCm}x${dimsOverride.heightCm}cm-lbr${activeSheet.sheetNumber}-${effectiveSide}-${slug}.png`
            );
            showNotice(
              `Snapshot 3D (Lbr ${activeSheet.sheetNumber} · ${effectiveSide === 'front' ? 'Depan' : 'Belakang'}) diunduh.`
            );
            return;
          }
        }
        await exportStudioMockupPng(config, targetPage, dimsOverride);
        showNotice(`Mockup PNG (${targetPage.label}) berhasil diunduh.`);
      } finally {
        setIsExporting(false);
      }
    },
    [
      activePage,
      activeSheet.sheetNumber,
      activeSheetDims,
      config,
      effectiveSide,
      isExporting,
      showNotice,
      workspaceView,
    ]
  );

  const handleExportFlat = useCallback(
    async (
      targetPage: PageConfig = activePage,
      dimsOverride: { widthCm: number; heightCm: number } = activeSheetDims
    ) => {
      if (isExporting) return;
      setIsExporting(true);
      try {
        await exportFlatPrintPng(config, targetPage, dimsOverride);
        showNotice(
          `Lembar cetak datar ${dimsOverride.widthCm}×${dimsOverride.heightCm} cm (${targetPage.label}) diunduh.`
        );
      } finally {
        setIsExporting(false);
      }
    },
    [activePage, activeSheetDims, config, isExporting, showNotice]
  );

  const pxW = cmToPx300Dpi(activeSheetDims.widthCm);
  const pxH = cmToPx300Dpi(activeSheetDims.heightCm);
  const is3D = config.previewMode === '3d';
  const cameraAngles = is3D ? CAMERA_ANGLES_3D : CAMERA_ANGLES_2D;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#18181B]">
      {/* Strictly compliant 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-[57px] bg-white border-b border-[#E4E6EB] px-5 lg:px-6 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setWorkspaceView('studio')}
          className="text-[17px] font-bold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          KalaMeja
        </button>

        <nav className="flex items-center gap-6 text-[13px] font-medium overflow-x-auto">
          {(
            [
              { id: 'studio', label: 'Studio Mockup' },
              { id: 'overview', label: 'Semua Lembar' },
              { id: 'specs', label: 'Spesifikasi Cetak' },
            ] as Array<{ id: WorkspaceView; label: string }>
          ).map((nav) => {
            const active = workspaceView === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setWorkspaceView(nav.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#18181B] text-[#18181B]'
                    : 'border-transparent text-[#64748B] hover:text-[#18181B]'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExportMockup(activePage)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {isExporting ? 'Menyimpan...' : 'Unduh Mockup PNG'}
            </span>
            <span className="sm:hidden">{isExporting ? '...' : 'Unduh'}</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Area */}
      {workspaceView === 'studio' && (
        <main className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-57px)]">
          {/* Inspector Panel */}
          <div className="order-2 lg:order-1">
            <InspectorPanel
              activeTab={inspectorTab}
              onTabChange={setInspectorTab}
              config={config}
              activePage={activePage}
              activeSheetNumber={activeSheet.sheetNumber}
              activeSheetDims={activeSheetDims}
              activeSide={effectiveSide}
              onSelectSide={handleSelectSide}
              onUpdateConfig={handleUpdateConfig}
              onChangeSheetCount={handleChangeSheetCount}
              onChangePrintSides={handleChangePrintSides}
              onSelectPreset={handleSelectPreset}
              onSwapOrientation={handleSwapOrientation}
              onUpdatePageImage={handleUpdatePageImage}
              onResetPageImage={handleResetPageImage}
              onApplyImageToAll={handleApplyImageToAll}
              onSwapSheetSides={handleSwapSheetSides}
              onUpdatePageCaption={handleUpdatePageCaption}
              onUpdatePageRole={handleUpdatePageRole}
              onBatchUploadPhotos={handleBatchUploadPhotos}
            />
          </div>

          {/* Interactive Studio Viewport Stage */}
          <section className="order-1 lg:order-2 flex-1 min-w-0 flex flex-col lg:h-[calc(100vh-57px)]">
            {/* Stage Controls Toolbar */}
            <div className="bg-white border-b border-[#E4E6EB] px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2 flex-wrap">
                {/* 3D Interactive vs 2D Ruler Switch */}
                <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                  <button
                    type="button"
                    onClick={() => handleUpdateConfig({ previewMode: '3d' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      is3D
                        ? 'bg-[#18181B] text-white shadow-2xs'
                        : 'text-[#64748B] hover:text-[#18181B]'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    3D Putar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateConfig({ previewMode: '2d' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !is3D
                        ? 'bg-white text-[#18181B] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#18181B]'
                    }`}
                  >
                    <Square className="w-3.5 h-3.5" />
                    2D &amp; Geser Foto
                  </button>
                </div>

                {/* Camera Angle Presets */}
                <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                  {cameraAngles.map((angle) => {
                    const active = config.cameraAngle === angle.id;
                    return (
                      <button
                        key={angle.id}
                        type="button"
                        onClick={() => handleSelectCameraAngle(angle.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-[#18181B] shadow-2xs'
                            : 'text-[#64748B] hover:text-[#18181B]'
                        }`}
                      >
                        {angle.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Backdrop Swatches + Ruler (2D) + Flat Export */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center gap-1.5" role="group" aria-label="Latar studio">
                  {STUDIO_BACKDROPS.map((bg) => {
                    const active = config.backdropId === bg.id;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        title={`Latar: ${bg.label}`}
                        onClick={() => handleUpdateConfig({ backdropId: bg.id })}
                        className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                          bg.isTransparent ? 'checker-bg' : ''
                        } ${
                          active
                            ? 'ring-2 ring-offset-1 ring-[#18181B] scale-105'
                            : 'border-black/15 hover:scale-105'
                        }`}
                        style={bg.isTransparent ? undefined : { background: bg.bgCss }}
                      />
                    );
                  })}
                </div>

                {!is3D && (
                  <button
                    type="button"
                    onClick={() => handleUpdateConfig({ showRulers: !config.showRulers })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      config.showRulers
                        ? 'border-[#18181B] bg-[#18181B] text-white'
                        : 'border-[#E2E5EC] bg-white text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Dimensi
                  </button>
                )}

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleExportFlat(activePage)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#E2E5EC] bg-white text-[#3F3F46] hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileImage className="w-3.5 h-3.5" />
                  Cetak Datar
                </button>
              </div>
            </div>

            {/* Center Viewport: True 3D Interactive OR 2D Precision Stage */}
            <div
              className={`relative flex-1 min-h-[430px] flex flex-col items-center justify-center overflow-hidden ${
                !is3D ? 'p-8 sm:p-12' : ''
              } ${!is3D && backdrop.isTransparent ? 'checker-bg' : ''}`}
              style={!is3D && !backdrop.isTransparent ? { background: backdrop.bgCss } : undefined}
            >
              {/* Quiet unboxed metadata line */}
              <div
                className={`pointer-events-none absolute top-4 left-5 z-10 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs ${
                  backdrop.isDark ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                <span className="font-medium">
                  Lembar {activeSheet.sheetNumber}/{sheets.length} · {activeSheetDims.categoryLabel}{' '}
                  · {effectiveSide === 'front' ? 'Depan (A)' : 'Belakang (B)'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {activeSheetDims.widthCm.toFixed(1)} × {activeSheetDims.heightCm.toFixed(1)} cm
                </span>
                <span className="hidden md:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden md:inline font-mono-num">
                  {pxW} × {pxH} px
                </span>
              </div>

              {notice && (
                <div className="absolute top-4 right-5 z-30 px-3.5 py-2 rounded-lg bg-[#18181B] text-white text-xs font-medium shadow-md">
                  {notice}
                </div>
              )}

              {is3D ? (
                <Calendar3DViewer
                  ref={viewer3dRef}
                  config={config}
                  frontDisplayPage={frontDisplayPage}
                  backDisplayPage={backDisplayPage}
                  frontDisplayDims={frontDisplayDims}
                  backDisplayDims={backDisplayDims}
                  activeSheetIndex={safeSheetIdx}
                  onFlipNext={() => handleStepSheet(1)}
                  onFlipPrev={() => handleStepSheet(-1)}
                />
              ) : (
                <CalendarMockup
                  config={config}
                  page={activePage}
                  maxWidthPx={580}
                  maxHeightPx={410}
                  overrideWidthCm={activeSheetDims.widthCm}
                  overrideHeightCm={activeSheetDims.heightCm}
                  onUpdateImage={handleUpdatePageImage}
                />
              )}
            </div>

            {/* Bottom Sheet & Side Switcher Bar */}
            <div className="bg-white border-t border-[#E4E6EB] px-3 sm:px-4 py-2.5 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleStepSheet(-1)}
                aria-label="Balik ke lembar sebelumnya"
                className="p-2 rounded-lg border border-[#E4E6EB] text-[#52525B] hover:text-[#18181B] hover:bg-[#F8FAFC] transition-colors shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Quick Sisi Depan / Belakang Toggle when 2-Sided is active */}
              {isDouble && (
                <div className="flex items-center gap-0.5 p-0.5 bg-[#F2F4F7] rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSelectSide('front')}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      effectiveSide === 'front'
                        ? 'bg-white text-[#18181B] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#18181B]'
                    }`}
                  >
                    Depan (A)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectSide('back')}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      effectiveSide === 'back'
                        ? 'bg-white text-[#18181B] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#18181B]'
                    }`}
                  >
                    Belakang (B)
                  </button>
                </div>
              )}

              <div className="flex-1 flex items-center gap-1.5 overflow-x-auto studio-scroll py-0.5">
                {sheets.map((sheet, idx) => {
                  const active = idx === safeSheetIdx;
                  const shortTag =
                    idx === 0
                      ? 'Cover Depan'
                      : sheets.length >= 2 && idx === sheets.length - 1
                        ? 'Cover Blkg'
                        : `Lbr ${sheet.sheetNumber}`;
                  return (
                    <button
                      key={sheet.id}
                      type="button"
                      onClick={() => handleSelectSheetWithFlip(idx)}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#18181B] bg-[#18181B] text-white'
                          : 'border-[#E4E6EB] bg-white text-[#3F3F46] hover:border-[#94A3B8]'
                      }`}
                    >
                      <span className="flex items-center gap-0.5 shrink-0">
                        <span className="w-4 h-4 rounded-[2px] overflow-hidden bg-slate-200 block">
                          <img
                            src={sheet.front.image.src}
                            alt={`Lbr ${sheet.sheetNumber} Depan`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </span>
                        {isDouble && (
                          <span className="w-4 h-4 rounded-[2px] overflow-hidden bg-slate-200 block opacity-85">
                            <img
                              src={sheet.back.image.src}
                              alt={`Lbr ${sheet.sheetNumber} Belakang`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </span>
                        )}
                      </span>
                      <span className="whitespace-nowrap font-mono-num">{shortTag}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => handleStepSheet(1)}
                aria-label="Balik ke lembar berikutnya"
                className="p-2 rounded-lg border border-[#E4E6EB] text-[#52525B] hover:text-[#18181B] hover:bg-[#F8FAFC] transition-colors shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </main>
      )}

      {workspaceView === 'overview' && (
        <main className="flex-1">
          {notice && (
            <div className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-lg bg-[#18181B] text-white text-xs font-medium shadow-lg">
              {notice}
            </div>
          )}
          <OverviewGrid
            config={config}
            sheets={sheets}
            activeSheetIndex={safeSheetIdx}
            activeSide={effectiveSide}
            onEditSheetSide={(sheetIdx, side) => {
              setActiveSheetIndex(sheetIdx);
              setActiveSide(side);
              setInspectorTab('gambar');
              setWorkspaceView('studio');
              if (config.previewMode === '3d') {
                const targetAngle: CameraAngle = side === 'back' ? 'back' : 'left-34';
                setConfig((prev) => ({ ...prev, cameraAngle: targetAngle }));
                window.setTimeout(() => {
                  viewer3dRef.current?.setCameraPreset(targetAngle);
                }, 80);
              }
            }}
            onBatchUploadPhotos={handleBatchUploadPhotos}
            onExportPage={(p, dims) => handleExportMockup(p, dims)}
          />
        </main>
      )}

      {workspaceView === 'specs' && (
        <main className="flex-1">
          {notice && (
            <div className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-lg bg-[#18181B] text-white text-xs font-medium shadow-lg">
              {notice}
            </div>
          )}
          <PrintSpecSheet
            config={config}
            activePage={activePage}
            activeSheetNumber={activeSheet.sheetNumber}
            activeSheetDims={activeSheetDims}
            activeSide={effectiveSide}
            isExporting={isExporting}
            onExportMockup={() => handleExportMockup(activePage, activeSheetDims)}
            onExportFlat={() => handleExportFlat(activePage, activeSheetDims)}
          />
        </main>
      )}
    </div>
  );
}
