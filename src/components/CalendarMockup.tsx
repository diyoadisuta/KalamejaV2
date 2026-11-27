import React, { useMemo, useRef, useState } from 'react';
import {
  buildCssFilter,
  buildMonthGrid,
  DAYS_MON_FIRST,
  DAYS_SUN_FIRST,
  getMonthHolidays,
  getWireCountForWidth,
  MONTHS_ID,
  PAPER_THEMES,
  STAND_COLORS,
  STUDIO_BACKDROPS,
  WIRE_COLORS,
} from '../data/calendarData';
import type { CalendarConfig, ImageAdjustments, PageConfig } from '../types/calendar';

interface CalendarMockupProps {
  config: CalendarConfig;
  page: PageConfig;
  /** Optional physical width override (e.g. for custom front/back cover size) */
  overrideWidthCm?: number;
  /** Optional physical height override (e.g. for custom front/back cover size) */
  overrideHeightCm?: number;
  /** Compact thumbnail mode for overview grid */
  compact?: boolean;
  /** Maximum bounding width in px for the calendar card */
  maxWidthPx?: number;
  /** Maximum bounding height in px for the calendar card */
  maxHeightPx?: number;
  /** Interactive photo drag handler (enabled in main studio) */
  onUpdateImage?: (patch: Partial<ImageAdjustments>) => void;
}

export const CalendarMockup: React.FC<CalendarMockupProps> = ({
  config,
  page,
  overrideWidthCm,
  overrideHeightCm,
  compact = false,
  maxWidthPx = 560,
  maxHeightPx = 420,
  onUpdateImage,
}) => {
  const [imgError, setImgError] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    frameW: number;
    frameH: number;
  } | null>(null);
  const photoFrameRef = useRef<HTMLDivElement | null>(null);

  // Reset error flag whenever image source changes
  const prevSrcRef = useRef(page.image.src);
  if (prevSrcRef.current !== page.image.src) {
    prevSrcRef.current = page.image.src;
    if (imgError) setImgError(false);
  }

  const paper = useMemo(
    () => PAPER_THEMES.find((p) => p.id === config.paperThemeId) ?? PAPER_THEMES[0],
    [config.paperThemeId]
  );
  const wire = useMemo(
    () => WIRE_COLORS.find((w) => w.id === config.wireColorId) ?? WIRE_COLORS[0],
    [config.wireColorId]
  );
  const stand = useMemo(
    () => STAND_COLORS.find((s) => s.id === config.standColorId) ?? STAND_COLORS[0],
    [config.standColorId]
  );
  const backdrop = useMemo(
    () => STUDIO_BACKDROPS.find((b) => b.id === config.backdropId) ?? STUDIO_BACKDROPS[0],
    [config.backdropId]
  );

  const isWall = config.calendarType === 'wall';
  const pageWidthCm = overrideWidthCm ?? config.widthCm;
  const pageHeightCm = overrideHeightCm ?? config.heightCm;

  // Compute physical-proportional px dimensions
  const basePxPerCm = compact ? (isWall ? 5.2 : 11.5) : isWall ? 10.5 : 23.5;
  const totalPhysicalH =
    isWall || config.cameraAngle === 'flat'
      ? pageHeightCm
      : pageHeightCm + (config.bindingStyle === 'wood-block' ? 2.4 : config.standBaseCm);

  const fitScaleW = maxWidthPx / (pageWidthCm * basePxPerCm);
  const fitScaleH = maxHeightPx / (totalPhysicalH * basePxPerCm);
  const scaleFactor = Math.min(1, fitScaleW, fitScaleH);
  const pxPerCm = basePxPerCm * scaleFactor;

  const cardW = Math.round(pageWidthCm * pxPerCm);
  const cardH = Math.round(pageHeightCm * pxPerCm);
  const standLipH =
    isWall || config.cameraAngle === 'flat' || compact
      ? 0
      : config.bindingStyle === 'wood-block'
        ? Math.round(2.3 * pxPerCm)
        : Math.round(config.standBaseCm * pxPerCm);

  const isFlat = config.cameraAngle === 'flat' || compact;
  const isLeft34 = !isFlat && config.cameraAngle === 'left-34';
  const isRight34 = !isFlat && config.cameraAngle === 'right-34';
  const showWire = isWall
    ? config.wallBindingStyle === 'spiral-hanger' && !isFlat
    : config.bindingStyle === 'wire-o' && !isFlat;
  const showKlepSeng = isWall && config.wallBindingStyle === 'klep-seng' && !isFlat;
  const showMataAyam = isWall && config.wallBindingStyle === 'mata-ayam' && !compact;
  const showWoodBlock = !isWall && config.bindingStyle === 'wood-block' && !isFlat;
  const wireCount = getWireCountForWidth(pageWidthCm);

  // Font family mapping
  const displayFontClass =
    config.fontStyle === 'editorial'
      ? 'font-editorial'
      : config.fontStyle === 'mono'
        ? 'font-mono-num'
        : '';

  // Calendar grid for non-cover pages
  const isCover = page.monthIndex === -1;
  const isNotes = page.monthIndex === -2;
  const monthInfo = page.monthIndex >= 0 ? MONTHS_ID[page.monthIndex] : null;
  const cells = useMemo(() => {
    if (page.monthIndex < 0) return [];
    return buildMonthGrid(config.year, page.monthIndex, config.startOnMonday, config.showHolidays);
  }, [config.year, page.monthIndex, config.startOnMonday, config.showHolidays]);

  const holidays = useMemo(() => {
    if (page.monthIndex < 0 || !config.showHolidays) return [];
    return getMonthHolidays(config.year, page.monthIndex);
  }, [config.showHolidays, config.year, page.monthIndex]);

  const dayHeaders = config.startOnMonday ? DAYS_MON_FIRST : DAYS_SUN_FIRST;

  // Interactive photo drag-to-pan handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onUpdateImage || compact) return;
    e.preventDefault();
    const rect = photoFrameRef.current?.getBoundingClientRect();
    if (!rect) return;
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: page.image.offsetX,
      origOffsetY: page.image.offsetY,
      frameW: rect.width,
      frameH: rect.height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragRef.current || !onUpdateImage) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const pctX = (dx / Math.max(80, dragRef.current.frameW)) * 100;
    const pctY = (dy / Math.max(80, dragRef.current.frameH)) * 100;
    const nextX = Math.max(-100, Math.min(100, Math.round(dragRef.current.origOffsetX + pctX)));
    const nextY = Math.max(-100, Math.min(100, Math.round(dragRef.current.origOffsetY + pctY)));
    onUpdateImage({ offsetX: nextX, offsetY: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Layout geometry calculation
  const isHorizontalSplit = config.layout === 'split-left' || config.layout === 'split-right';
  const isTopPhoto = config.layout === 'top-photo';
  const isFullBleed = config.layout === 'full-bleed';

  // Top breathing space for punched wire holes or wall hardware
  const topHoleClearance = isWall
    ? config.wallBindingStyle === 'klep-seng'
      ? Math.max(10, Math.round(pxPerCm * 1.45))
      : config.wallBindingStyle === 'mata-ayam'
        ? Math.max(12, Math.round(pxPerCm * 1.75))
        : Math.max(8, Math.round(pxPerCm * 1.1))
    : config.bindingStyle === 'wire-o'
      ? Math.max(8, Math.round(pxPerCm * 0.85))
      : 0;
  const photoPadPx = Math.round((config.photoPaddingMm / 10) * pxPerCm);

  // Adaptive typography scale based on calendar panel size
  const calAreaW = isHorizontalSplit ? cardW * (1 - config.photoRatio / 100) : cardW;
  const calAreaH = isTopPhoto ? cardH * (1 - config.photoRatio / 100) : cardH;
  const minCalDim = Math.min(calAreaW, calAreaH);
  const titlePx = Math.max(compact ? 8 : 11, Math.min(compact ? 14 : 26, Math.round(minCalDim * 0.115)));
  const numPx = Math.max(compact ? 6.5 : 8.5, Math.min(compact ? 10 : 14.5, Math.round(minCalDim * 0.062)));
  const dayHdrPx = Math.max(compact ? 5.5 : 7, Math.min(compact ? 8 : 10.5, Math.round(minCalDim * 0.044)));
  const captionPx = Math.max(compact ? 5.5 : 7.5, Math.min(compact ? 8 : 10.5, Math.round(minCalDim * 0.045)));

  // CSS 3D perspective transform for studio angle
  const stageTransform = isLeft34
    ? 'perspective(1350px) rotateY(15deg) rotateX(4deg)'
    : isRight34
      ? 'perspective(1350px) rotateY(-15deg) rotateX(4deg)'
      : !isFlat
        ? 'perspective(1350px) rotateX(3deg)'
        : 'none';

  const rulerTextClass = backdrop.isDark ? 'text-slate-300' : 'text-slate-600';
  const rulerLineClass = backdrop.isDark ? 'bg-slate-500/70' : 'bg-slate-400/80';

  // Render the photo element with full user adjustments
  const renderPhotoBox = (extraStyle?: React.CSSProperties) => {
    const imgStyle: React.CSSProperties = {
      width: '100%',
      height: '100%',
      objectFit: page.image.fit,
      transform: `translate(${page.image.offsetX * 0.5}%, ${page.image.offsetY * 0.5}%) scale(${page.image.zoom}) rotate(${page.image.rotation}deg) scaleX(${page.image.flipX ? -1 : 1})`,
      filter: buildCssFilter(page.image),
      transition: isDragging ? 'none' : 'transform 120ms ease-out, filter 120ms ease-out',
    };

    return (
      <div
        ref={photoFrameRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          padding: isFullBleed ? 0 : `${photoPadPx}px`,
          paddingTop:
            !isFullBleed && (isTopPhoto || isHorizontalSplit)
              ? `${Math.max(photoPadPx, topHoleClearance + (photoPadPx > 0 ? photoPadPx * 0.4 : 0))}px`
              : `${photoPadPx}px`,
          ...extraStyle,
        }}
        className={`relative overflow-hidden select-none group ${
          onUpdateImage && !compact ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
      >
        <div
          className="relative w-full h-full overflow-hidden bg-slate-200/70"
          style={{
            borderRadius: isFullBleed ? 0 : `${Math.round(config.photoRadiusPx * scaleFactor)}px`,
          }}
        >
          {page.image.src && !imgError ? (
            <img
              src={page.image.src}
              alt={page.label}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setImgError(true)}
              style={imgStyle}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 text-slate-500 p-3 text-center">
              <svg
                className="w-7 h-7 mb-1 opacity-60"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="8.5" cy="9.5" r="1.5" />
                <path d="M21 16l-5-5L5 20" />
              </svg>
              {!compact && <span className="text-[11px] font-medium">Unggah foto Anda</span>}
            </div>
          )}

          {/* Subtle drag hint only on hover in studio mode */}
          {onUpdateImage && !compact && !isDragging && (
            <div className="pointer-events-none absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/55 text-white text-[10px] font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-150">
              Seret untuk geser foto
            </div>
          )}
        </div>
      </div>
    );
  };

  // Render Cover Content
  const renderCoverOverlayOrSide = (overlayMode: boolean) => {
    const padX = Math.max(compact ? 8 : 14, Math.round(cardW * 0.045));
    const padY = Math.max(compact ? 8 : 12, Math.round(cardH * 0.05));

    if (overlayMode) {
      return (
        <div
          className="absolute inset-0 flex flex-col justify-end pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.18) 45%, rgba(0,0,0,0.72) 100%)',
            padding: `${padY}px ${padX}px`,
          }}
        >
          <div className="text-white/80 font-mono-num" style={{ fontSize: `${Math.max(8, dayHdrPx)}px` }}>
            {config.year}
          </div>
          <div
            className={`text-white font-semibold tracking-tight leading-tight mt-0.5 ${displayFontClass}`}
            style={{ fontSize: `${Math.round(titlePx * 1.25)}px` }}
          >
            {config.coverTitle || `Kalender Meja ${config.year}`}
          </div>
          {config.coverSubtitle && (
            <div
              className="text-white/85 mt-1 leading-snug"
              style={{ fontSize: `${Math.max(7, captionPx * 1.05)}px` }}
            >
              {config.coverSubtitle}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        className="flex flex-col justify-between h-full"
        style={{
          padding: `${padY}px ${padX}px`,
          paddingTop: `${Math.max(padY, topHoleClearance + 4)}px`,
          color: paper.textPrimary,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-mono-num font-semibold tracking-wider"
            style={{ fontSize: `${Math.max(8, dayHdrPx * 1.1)}px`, color: config.accentColor }}
          >
            {config.year}
          </span>
          <span
            className="truncate"
            style={{ fontSize: `${Math.max(6, captionPx * 0.9)}px`, color: paper.textMuted }}
          >
            12 Bulan
          </span>
        </div>

        <div className="my-auto py-1">
          <div
            className={`font-semibold tracking-tight leading-tight ${displayFontClass}`}
            style={{ fontSize: `${Math.round(titlePx * 1.18)}px` }}
          >
            {config.coverTitle || `Kalender Meja ${config.year}`}
          </div>
          {config.coverSubtitle && (
            <div
              className="mt-1.5 leading-snug"
              style={{ fontSize: `${Math.max(7, captionPx * 1.05)}px`, color: paper.textMuted }}
            >
              {config.coverSubtitle}
            </div>
          )}
        </div>

        <div
          className="pt-1.5 border-t truncate"
          style={{
            borderColor: paper.gridBorder,
            fontSize: `${Math.max(6, captionPx * 0.9)}px`,
            color: paper.textMuted,
          }}
        >
          {config.brandFooter || 'Edisi Custom'}
        </div>
      </div>
    );
  };

  // Render Monthly Calendar Grid Panel
  const renderCalendarGridPanel = (overlayMode: boolean) => {
    const padX = Math.max(compact ? 6 : 12, Math.round(calAreaW * 0.065));
    const padY = Math.max(compact ? 5 : 10, Math.round(calAreaH * 0.055));
    const numRows = cells.length / 7;
    const textMain = overlayMode ? '#FFFFFF' : paper.textPrimary;
    const textSub = overlayMode ? 'rgba(255,255,255,0.78)' : paper.textMuted;
    const borderCol = overlayMode ? 'rgba(255,255,255,0.22)' : paper.gridBorder;
    const accentHoliday = overlayMode ? '#FCA5A5' : config.accentColor;

    return (
      <div
        className={`flex flex-col justify-between h-full min-h-0 ${overlayMode ? 'pointer-events-none' : ''}`}
        style={{
          padding: `${padY}px ${padX}px`,
          paddingTop:
            !overlayMode && isHorizontalSplit ? `${Math.max(padY, topHoleClearance + 4)}px` : `${padY}px`,
          color: textMain,
        }}
      >
        {/* Month + Year Header */}
        <div
          className="flex items-baseline justify-between gap-2 pb-1 border-b shrink-0"
          style={{ borderColor: borderCol }}
        >
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span
              className="font-mono-num font-semibold shrink-0"
              style={{ fontSize: `${Math.max(7, dayHdrPx * 1.05)}px`, color: accentHoliday }}
            >
              {String(page.monthIndex + 1).padStart(2, '0')}
            </span>
            <span
              className={`font-semibold tracking-tight truncate leading-none ${displayFontClass}`}
              style={{ fontSize: `${titlePx}px` }}
            >
              {monthInfo?.full}
            </span>
          </div>
          <span
            className="font-mono-num shrink-0"
            style={{ fontSize: `${Math.max(7, dayHdrPx * 1.15)}px`, color: textSub }}
          >
            {config.year}
          </span>
        </div>

        {/* Days of Week + Dates Matrix */}
        <div className="flex-1 flex flex-col justify-center min-h-0 my-1">
          <div className="grid grid-cols-7 text-center mb-0.5">
            {dayHeaders.map((d) => {
              const isSunCol = d === 'Min';
              return (
                <div
                  key={d}
                  className="font-semibold"
                  style={{
                    fontSize: `${dayHdrPx}px`,
                    color: isSunCol ? accentHoliday : textSub,
                  }}
                >
                  {d}
                </div>
              );
            })}
          </div>

          <div
            className="grid grid-cols-7 flex-1 items-center text-center"
            style={{ gridTemplateRows: `repeat(${numRows}, minmax(0, 1fr))` }}
          >
            {cells.map((cell, idx) => {
              const isRed = cell.isSunday || cell.isHoliday;
              return (
                <div
                  key={idx}
                  className="flex items-center justify-center font-mono-num leading-none"
                  style={{
                    fontSize: `${numPx}px`,
                    fontWeight: cell.isHoliday ? 600 : 400,
                    color: cell.day === null ? 'transparent' : isRed ? accentHoliday : textMain,
                  }}
                  title={cell.holidayName}
                >
                  {cell.day ?? '.'}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer: Holiday summary or custom caption */}
        <div
          className="pt-1 border-t shrink-0 flex items-center justify-between gap-2 overflow-hidden"
          style={{ borderColor: borderCol }}
        >
          {holidays.length > 0 && !compact ? (
            <div
              className="truncate"
              style={{ fontSize: `${Math.max(6.5, captionPx * 0.88)}px`, color: textSub }}
            >
              <span style={{ color: accentHoliday }} className="font-mono-num font-semibold">
                {holidays[0].day}
              </span>{' '}
              {holidays[0].name}
              {holidays.length > 1 ? ` · +${holidays.length - 1} libur` : ''}
            </div>
          ) : (
            <div
              className="truncate"
              style={{ fontSize: `${Math.max(6, captionPx * 0.88)}px`, color: textSub }}
            >
              {page.caption || config.brandFooter}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderNotesPanel = (overlayMode: boolean) => {
    const padX = Math.max(compact ? 6 : 12, Math.round(calAreaW * 0.065));
    const padY = Math.max(compact ? 5 : 10, Math.round(calAreaH * 0.055));
    const textMain = overlayMode ? '#FFFFFF' : paper.textPrimary;
    const textSub = overlayMode ? 'rgba(255,255,255,0.78)' : paper.textMuted;
    const borderCol = overlayMode ? 'rgba(255,255,255,0.22)' : paper.gridBorder;

    return (
      <div
        className={`flex flex-col justify-between h-full min-h-0 ${overlayMode ? 'pointer-events-none' : ''}`}
        style={{
          padding: `${padY}px ${padX}px`,
          paddingTop:
            !overlayMode && isHorizontalSplit ? `${Math.max(padY, topHoleClearance + 4)}px` : `${padY}px`,
          color: textMain,
        }}
      >
        <div className="flex items-baseline justify-between gap-2 pb-1">
          <span
            className={`font-semibold tracking-tight leading-none ${displayFontClass}`}
            style={{ fontSize: `${Math.round(titlePx * 0.92)}px` }}
          >
            Catatan
          </span>
          <span
            className="font-mono-num shrink-0"
            style={{ fontSize: `${Math.max(7, dayHdrPx * 1.1)}px`, color: textSub }}
          >
            {config.year}
          </span>
        </div>

        <div className="flex-1 flex flex-col justify-evenly py-1">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="w-full border-b" style={{ borderColor: borderCol }} />
          ))}
        </div>

        <div
          className="pt-1 truncate"
          style={{ fontSize: `${Math.max(6, captionPx * 0.88)}px`, color: textSub }}
        >
          {page.caption || config.brandFooter}
        </div>
      </div>
    );
  };

  // Render Calendar Sheet Face
  const renderSheetContent = () => {
    if (config.designMode === 'ready-artwork') {
      return (
        <div className="relative w-full h-full">
          {renderPhotoBox({ width: '100%', height: '100%', padding: 0 })}
        </div>
      );
    }

    if (isFullBleed) {
      return (
        <div className="relative w-full h-full">
          {renderPhotoBox({ width: '100%', height: '100%' })}
          {isCover ? (
            renderCoverOverlayOrSide(true)
          ) : (
            <div
              className="absolute inset-x-0 bottom-0 pointer-events-none"
              style={{
                height: `${Math.max(44, 100 - config.photoRatio + 16)}%`,
                background:
                  'linear-gradient(180deg, rgba(10,12,16,0) 0%, rgba(10,12,16,0.58) 28%, rgba(10,12,16,0.86) 100%)',
              }}
            >
              {isNotes ? renderNotesPanel(true) : renderCalendarGridPanel(true)}
            </div>
          )}
        </div>
      );
    }

    if (isTopPhoto) {
      return (
        <div className="flex flex-col w-full h-full">
          <div style={{ height: `${config.photoRatio}%` }} className="w-full shrink-0">
            {renderPhotoBox({ width: '100%', height: '100%' })}
          </div>
          <div className="flex-1 min-h-0 w-full">
            {isCover
              ? renderCoverOverlayOrSide(false)
              : isNotes
                ? renderNotesPanel(false)
                : renderCalendarGridPanel(false)}
          </div>
        </div>
      );
    }

    // Horizontal split: split-left or split-right
    const photoFirst = config.layout === 'split-left';
    return (
      <div className={`flex w-full h-full ${photoFirst ? 'flex-row' : 'flex-row-reverse'}`}>
        <div style={{ width: `${config.photoRatio}%` }} className="h-full shrink-0">
          {renderPhotoBox({ width: '100%', height: '100%' })}
        </div>
        <div className="flex-1 min-w-0 h-full">
          {isCover
            ? renderCoverOverlayOrSide(false)
            : isNotes
              ? renderNotesPanel(false)
              : renderCalendarGridPanel(false)}
        </div>
      </div>
    );
  };

  // Wire-O metallic loops positioned along top edge (leaves center hanger gap for wall spiral)
  const wireLoops = useMemo(() => {
    const needsLoops = isWall
      ? config.wallBindingStyle === 'spiral-hanger'
      : config.bindingStyle === 'wire-o';
    if (!needsLoops) return [];
    const arr: number[] = [];
    const marginPct = 7;
    const span = 100 - marginPct * 2;
    for (let i = 0; i < wireCount; i++) {
      const pct = wireCount === 1 ? 50 : marginPct + (span * i) / (wireCount - 1);
      if (isWall && Math.abs(pct - 50) < 8.5) continue;
      arr.push(pct);
    }
    return arr;
  }, [config.bindingStyle, config.wallBindingStyle, isWall, wireCount]);

  // Punched holes inside paper top edge
  const showHoles = isWall
    ? config.wallBindingStyle === 'spiral-hanger' && !compact
    : config.bindingStyle === 'wire-o' && !compact;

  const sideDepthPx = !isWall && (isLeft34 || isRight34) ? Math.max(18, Math.round(pxPerCm * 1.45)) : 0;

  return (
    <div className="relative inline-flex items-center justify-center select-none">
      {/* Architectural Dimension Rulers */}
      {config.showRulers && !compact && (
        <>
          {/* Top Width Dimension Line */}
          <div
            className="absolute left-0 right-0 flex items-center justify-center pointer-events-none"
            style={{ top: showWire ? -36 : -26 }}
          >
            <div className="relative flex items-center w-full" style={{ maxWidth: cardW }}>
              <div className={`w-px h-2.5 ${rulerLineClass}`} />
              <div className={`flex-1 h-px ${rulerLineClass}`} />
              <span className={`px-2 text-[11px] font-mono-num font-medium whitespace-nowrap ${rulerTextClass}`}>
                {pageWidthCm.toFixed(1)} cm
              </span>
              <div className={`flex-1 h-px ${rulerLineClass}`} />
              <div className={`w-px h-2.5 ${rulerLineClass}`} />
            </div>
          </div>

          {/* Right Height Dimension Line */}
          <div
            className="absolute top-0 flex flex-col items-center justify-center pointer-events-none"
            style={{
              right: isLeft34 ? -(sideDepthPx + 42) : -42,
              height: cardH,
            }}
          >
            <div className={`h-px w-2.5 ${rulerLineClass}`} />
            <div className={`flex-1 w-px ${rulerLineClass}`} />
            <span
              className={`py-1.5 text-[11px] font-mono-num font-medium whitespace-nowrap ${rulerTextClass}`}
              style={{ writingMode: 'vertical-rl' }}
            >
              {pageHeightCm.toFixed(1)} cm
            </span>
            <div className={`flex-1 w-px ${rulerLineClass}`} />
            <div className={`h-px w-2.5 ${rulerLineClass}`} />
          </div>
        </>
      )}

      {/* Main 3D Mockup Assembly */}
      <div
        className="relative"
        style={{
          width: cardW,
          height: cardH + standLipH,
          transform: stageTransform,
          transformStyle: 'preserve-3d',
          transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), width 160ms ease-out, height 160ms ease-out',
        }}
      >
        {/* Ground Contact & Ambient Desk Cast Shadow (Desk Calendar only) */}
        {!isFlat && !isWall && (
          <>
            <div
              className="pointer-events-none absolute -bottom-3 rounded-[50%]"
              style={{
                left: isLeft34 ? '-4%' : isRight34 ? '-8%' : '-5%',
                right: isLeft34 ? '-10%' : isRight34 ? '-4%' : '-5%',
                height: Math.max(18, Math.round(pxPerCm * 1.4)),
                background: backdrop.isDark
                  ? 'radial-gradient(ellipse at center, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.28) 55%, rgba(0,0,0,0) 78%)'
                  : 'radial-gradient(ellipse at center, rgba(15,23,42,0.28) 0%, rgba(15,23,42,0.12) 52%, rgba(15,23,42,0) 78%)',
                filter: 'blur(6px)',
                transform: isLeft34
                  ? 'translateX(14px)'
                  : isRight34
                    ? 'translateX(-14px)'
                    : 'none',
              }}
            />
            <div
              className="pointer-events-none absolute -bottom-1 inset-x-1 h-2.5 rounded-full"
              style={{
                background: backdrop.isDark ? 'rgba(0,0,0,0.65)' : 'rgba(15,23,42,0.22)',
                filter: 'blur(3px)',
              }}
            />
          </>
        )}

        {/* 3D Triangular A-Frame Easel Back Leg (visible in 3/4 angles for Desk Calendar) */}
        {(isLeft34 || isRight34) && !showWoodBlock && !isWall && (
          <div
            className="pointer-events-none absolute top-0 bottom-0"
            style={{
              width: sideDepthPx + 14,
              [isLeft34 ? 'right' : 'left']: -(sideDepthPx + 2),
              clipPath: isLeft34
                ? 'polygon(0% 1%, 22% 1%, 100% 97%, 0% 100%)'
                : 'polygon(78% 1%, 100% 1%, 100% 100%, 0% 97%)',
              background: `linear-gradient(${isLeft34 ? '105deg' : '255deg'}, ${stand.secondaryHex ?? stand.hex} 0%, ${stand.hex} 52%, ${stand.secondaryHex ?? stand.hex} 100%)`,
              boxShadow: 'inset 0 0 12px rgba(0,0,0,0.28)',
            }}
          />
        )}

        {/* Hardboard Tent Stand Body (Desk Calendar only) */}
        {!isFlat && !showWoodBlock && !isWall && (
          <div
            className="absolute inset-x-0 top-0 bottom-0 rounded-[3px] overflow-hidden"
            style={{
              backgroundColor: stand.hex,
              boxShadow:
                '0 14px 32px -10px rgba(15,23,42,0.32), inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -2px 5px rgba(0,0,0,0.22)',
            }}
          >
            {/* Subtle linen texture & bottom stand branding */}
            <div
              className="absolute inset-x-0 bottom-0 flex items-center justify-center px-3"
              style={{
                height: standLipH,
                background: `linear-gradient(180deg, rgba(0,0,0,0.14) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0.12) 100%)`,
              }}
            >
              {standLipH >= 20 && config.brandFooter && (
                <span
                  className="truncate tracking-wide font-medium"
                  style={{
                    fontSize: `${Math.max(8, Math.min(11, Math.round(standLipH * 0.28)))}px`,
                    color:
                      stand.id === 'warm-ivory' || stand.id === 'cool-gray'
                        ? 'rgba(24,24,27,0.68)'
                        : 'rgba(255,255,255,0.72)',
                  }}
                >
                  {config.brandFooter}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Wood Block Stand Base (Desk Calendar only) */}
        {showWoodBlock && !isWall && (
          <div
            className="absolute inset-x-[-4px] bottom-0 rounded-[4px] overflow-hidden"
            style={{
              height: standLipH + 8,
              background: `linear-gradient(180deg, ${stand.hex} 0%, ${stand.secondaryHex ?? stand.hex} 100%)`,
              boxShadow:
                '0 12px 26px -6px rgba(15,23,42,0.38), inset 0 2px 1px rgba(255,255,255,0.28), inset 0 -3px 6px rgba(0,0,0,0.28)',
            }}
          >
            {/* Wood slot groove */}
            <div className="w-full h-1.5 bg-black/30" />
            <div className="h-[calc(100%-6px)] flex items-center justify-center px-3">
              {config.brandFooter && (
                <span
                  className="truncate tracking-wide font-medium"
                  style={{
                    fontSize: `${Math.max(8, Math.min(11, Math.round(standLipH * 0.28)))}px`,
                    color: 'rgba(255,255,255,0.78)',
                  }}
                >
                  {config.brandFooter}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Subtle Multi-Sheet Paper Stack Edge behind front page */}
        {!isFlat && !showWoodBlock && (
          <>
            <div
              className="pointer-events-none absolute inset-x-[2px] rounded-b-[2px]"
              style={{
                top: 2,
                height: cardH + 3,
                backgroundColor: paper.isDark ? '#272a30' : '#E5E7EB',
                boxShadow: '0 2px 4px rgba(0,0,0,0.16)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-x-[1px] rounded-b-[2px]"
              style={{
                top: 1,
                height: cardH + 1.5,
                backgroundColor: paper.isDark ? '#21242a' : '#F3F4F6',
              }}
            />
          </>
        )}

        {/* Front Calendar Paper Sheet */}
        <div
          className="relative overflow-hidden paper-grain"
          style={{
            width: cardW,
            height: cardH,
            backgroundColor: paper.surface,
            borderRadius: '2px',
            boxShadow: isFlat
              ? '0 1px 3px rgba(15,23,42,0.1), 0 0 0 1px rgba(15,23,42,0.08)'
              : isWall
                ? '0 20px 38px -10px rgba(15,23,42,0.34), 0 4px 10px -2px rgba(15,23,42,0.16)'
                : '0 3px 10px -2px rgba(15,23,42,0.24), inset 0 1px 0 rgba(255,255,255,0.45)',
          }}
        >
          {/* Punched Paper Holes for Wire-O / Wall Spiral */}
          {showHoles && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
              {wireLoops.map((pct, i) => (
                <div
                  key={i}
                  className="absolute rounded-[2px]"
                  style={{
                    left: `${pct}%`,
                    top: Math.max(4, Math.round(pxPerCm * 0.28)),
                    width: Math.max(5, Math.round(pxPerCm * 0.34)),
                    height: Math.max(4, Math.round(pxPerCm * 0.24)),
                    transform: 'translateX(-50%)',
                    backgroundColor: isFlat ? '#D1D5DB' : isWall ? '#1F2937' : stand.secondaryHex ?? '#111827',
                    boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.55)',
                  }}
                />
              ))}
              {isWall && (
                <div
                  className="absolute left-1/2 -translate-x-1/2 top-0 rounded-b-full"
                  style={{
                    width: Math.max(16, Math.round(pxPerCm * 2.1)),
                    height: Math.max(8, Math.round(pxPerCm * 1.05)),
                    backgroundColor: backdrop.isDark ? '#1E222B' : '#CBD5E1',
                  }}
                />
              )}
            </div>
          )}

          {/* Mata Ayam Metallic Grommet Eyelet */}
          {showMataAyam && (
            <div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 rounded-full flex items-center justify-center"
              style={{
                top: Math.max(6, Math.round(pxPerCm * 0.72)),
                width: Math.max(10, Math.round(pxPerCm * 0.96)),
                height: Math.max(10, Math.round(pxPerCm * 0.96)),
                background: `radial-gradient(circle at 35% 35%, ${wire.secondaryHex ?? wire.hex}, ${wire.hex})`,
                boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
              }}
            >
              <div
                className="rounded-full"
                style={{
                  width: '54%',
                  height: '54%',
                  backgroundColor: '#475569',
                  boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.6)',
                }}
              />
            </div>
          )}

          {/* Actual Page Layout Content */}
          {renderSheetContent()}

          {/* Subtle directional studio lighting sheen */}
          {!isFlat && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: isLeft34
                  ? 'linear-gradient(112deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.06) 100%)'
                  : isRight34
                    ? 'linear-gradient(248deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.06) 100%)'
                    : 'linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.04) 100%)',
              }}
            />
          )}
        </div>

        {/* Twin-Loop Metallic Wire-O Rings + Wall Wire Hanger Arch */}
        {showWire && (
          <div
            className="pointer-events-none absolute inset-x-0 z-30"
            style={{
              top: -Math.max(8, Math.round(pxPerCm * 0.52)),
              height: Math.max(16, Math.round(pxPerCm * 0.96)),
            }}
          >
            {isWall && (
              <div
                className="absolute left-1/2 -translate-x-1/2 rounded-t-full border-b-0"
                style={{
                  top: -Math.max(12, Math.round(pxPerCm * 1.15)),
                  width: Math.max(24, Math.round(pxPerCm * 3.1)),
                  height: Math.max(16, Math.round(pxPerCm * 1.65)),
                  borderWidth: Math.max(2.5, Math.round(pxPerCm * 0.16)),
                  borderStyle: 'solid',
                  borderColor: wire.hex,
                }}
              >
                <div
                  className="absolute left-1/2 -translate-x-1/2 top-0.5 rounded-full bg-slate-600 shadow-xs"
                  style={{
                    width: Math.max(6, Math.round(pxPerCm * 0.44)),
                    height: Math.max(6, Math.round(pxPerCm * 0.44)),
                  }}
                />
              </div>
            )}
            {wireLoops.map((pct, i) => {
              const loopW = Math.max(7, Math.round(pxPerCm * 0.42));
              const wireStroke = Math.max(2, Math.round(pxPerCm * 0.11));
              return (
                <div
                  key={i}
                  className="absolute top-0 bottom-0 flex justify-between"
                  style={{
                    left: `${pct}%`,
                    width: loopW,
                    transform: 'translateX(-50%)',
                  }}
                >
                  {[0, 1].map((strand) => (
                    <div
                      key={strand}
                      className="h-full rounded-full"
                      style={{
                        width: wireStroke,
                        background: `linear-gradient(180deg, ${wire.secondaryHex ?? wire.hex} 0%, ${wire.hex} 48%, ${wire.secondaryHex ?? wire.hex} 78%, ${wire.hex} 100%)`,
                        boxShadow: '1px 2px 3px rgba(0,0,0,0.34)',
                      }}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* Klep Seng / Klem Kaleng Metallic Top Clamp Bar */}
        {showKlepSeng && (
          <div className="pointer-events-none absolute inset-x-[-3px] top-[-2px] z-30">
            {/* Hanging loop tab */}
            <div
              className="mx-auto rounded-t-full border-b-0"
              style={{
                width: Math.max(14, Math.round(pxPerCm * 1.4)),
                height: Math.max(9, Math.round(pxPerCm * 0.85)),
                marginBottom: -2,
                borderWidth: Math.max(2.5, Math.round(pxPerCm * 0.16)),
                borderStyle: 'solid',
                borderColor: wire.hex,
              }}
            />
            <div
              className="w-full rounded-[3px]"
              style={{
                height: Math.max(10, Math.round(pxPerCm * 1.25)),
                background: `linear-gradient(180deg, ${wire.secondaryHex ?? wire.hex} 0%, ${wire.hex} 42%, ${wire.secondaryHex ?? wire.hex} 82%, ${wire.hex} 100%)`,
                boxShadow: '0 3px 8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.35)',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
