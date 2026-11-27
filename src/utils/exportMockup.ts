import {
  buildCssFilter,
  buildMonthGrid,
  DAYS_MON_FIRST,
  DAYS_SUN_FIRST,
  getMaxCalendarDimensions,
  getMonthHolidays,
  getWireCountForWidth,
  MONTHS_ID,
  PAPER_THEMES,
  STAND_COLORS,
  STUDIO_BACKDROPS,
  WIRE_COLORS,
} from '../data/calendarData';
import type { CalendarConfig, PageConfig } from '../types/calendar';

export function getSpineWireWidthCm(config: CalendarConfig): number {
  if (!config.customCoverSize) return config.widthCm;
  const hasBackCover = config.sheetCount >= 2;
  return Math.min(
    config.widthCm,
    config.frontCoverWidthCm,
    hasBackCover ? config.backCoverWidthCm : config.widthCm
  );
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

export function loadImageCached(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imageCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      resolve(null);
    };
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawAdjustedPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  radius: number,
  page: PageConfig,
  bgColor = '#E2E8F0'
) {
  ctx.save();
  if (radius > 0) {
    drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(boxX, boxY, boxW, boxH);
    ctx.clip();
  }

  ctx.fillStyle = bgColor;
  ctx.fillRect(boxX, boxY, boxW, boxH);

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const boxAspect = boxW / boxH;

    let drawW: number;
    let drawH: number;

    if (page.image.fit === 'cover') {
      if (imgAspect > boxAspect) {
        drawH = boxH;
        drawW = boxH * imgAspect;
      } else {
        drawW = boxW;
        drawH = boxW / imgAspect;
      }
    } else {
      if (imgAspect > boxAspect) {
        drawW = boxW;
        drawH = boxW / imgAspect;
      } else {
        drawH = boxH;
        drawW = boxH * imgAspect;
      }
    }

    const cx = boxX + boxW / 2 + ((page.image.offsetX * 0.5) / 100) * boxW;
    const cy = boxY + boxH / 2 + ((page.image.offsetY * 0.5) / 100) * boxH;

    ctx.filter = buildCssFilter(page.image);
    ctx.translate(cx, cy);
    ctx.rotate((page.image.rotation * Math.PI) / 180);
    ctx.scale(page.image.zoom * (page.image.flipX ? -1 : 1), page.image.zoom);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.filter = 'none';
  }

  ctx.restore();
}

function getDisplayFontFamily(fontStyle: CalendarConfig['fontStyle']): string {
  if (fontStyle === 'editorial') return '"Fraunces", Georgia, serif';
  if (fontStyle === 'mono') return '"JetBrains Mono", monospace';
  return '"Plus Jakarta Sans", -apple-system, sans-serif';
}

export function drawCalendarFace(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  config: CalendarConfig,
  page: PageConfig,
  cardX: number,
  cardY: number,
  cardW: number,
  cardH: number,
  pxPerCm: number,
  showHoles: boolean
) {
  const paper = PAPER_THEMES.find((p) => p.id === config.paperThemeId) ?? PAPER_THEMES[0];
  const stand = STAND_COLORS.find((s) => s.id === config.standColorId) ?? STAND_COLORS[0];

  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, Math.round(pxPerCm * 0.06));
  ctx.fillStyle = paper.surface;
  ctx.fill();
  ctx.clip();

  // READY-ARTWORK MODE: 100% pure custom file mounted edge-to-edge (no generated text/grid)
  if (config.designMode === 'ready-artwork') {
    drawAdjustedPhoto(ctx, img, cardX, cardY, cardW, cardH, 0, page, paper.surface);
  } else {
    const isCover = page.monthIndex === -1;
    const isNotes = page.monthIndex === -2;
    const isCoverOrNotes = isCover || isNotes;
    const isHorizontalSplit = config.layout === 'split-left' || config.layout === 'split-right';
    const isTopPhoto = config.layout === 'top-photo';
    const isFullBleed = config.layout === 'full-bleed';

    const isWall = config.calendarType === 'wall';
    const topHoleClearance = isWall
      ? config.wallBindingStyle === 'klep-seng'
        ? pxPerCm * 1.45
        : config.wallBindingStyle === 'mata-ayam'
          ? pxPerCm * 1.75
          : pxPerCm * 1.1
      : config.bindingStyle === 'wire-o'
        ? pxPerCm * 0.85
        : 0;
    const padPx = (config.photoPaddingMm / 10) * pxPerCm;
    const photoRadius = (config.photoRadiusPx / 23.5) * pxPerCm;

    let photoBox = { x: cardX, y: cardY, w: cardW, h: cardH };
    let calBox = { x: cardX, y: cardY, w: cardW, h: cardH };

    if (isFullBleed) {
      photoBox = { x: cardX, y: cardY, w: cardW, h: cardH };
      const overlayH = cardH * (Math.max(44, 100 - config.photoRatio + 16) / 100);
      calBox = { x: cardX, y: cardY + cardH - overlayH, w: cardW, h: overlayH };
    } else if (isTopPhoto) {
      const pH = cardH * (config.photoRatio / 100);
      const topP = Math.max(padPx, topHoleClearance + (padPx > 0 ? padPx * 0.4 : 0));
      photoBox = {
        x: cardX + padPx,
        y: cardY + topP,
        w: cardW - padPx * 2,
        h: Math.max(20, pH - topP - padPx),
      };
      calBox = { x: cardX, y: cardY + pH, w: cardW, h: cardH - pH };
    } else {
      const pW = cardW * (config.photoRatio / 100);
      const topP = Math.max(padPx, topHoleClearance + (padPx > 0 ? padPx * 0.4 : 0));
      if (config.layout === 'split-left') {
        photoBox = {
          x: cardX + padPx,
          y: cardY + topP,
          w: Math.max(20, pW - padPx * 2),
          h: Math.max(20, cardH - topP - padPx),
        };
        calBox = { x: cardX + pW, y: cardY, w: cardW - pW, h: cardH };
      } else {
        photoBox = {
          x: cardX + (cardW - pW) + padPx,
          y: cardY + topP,
          w: Math.max(20, pW - padPx * 2),
          h: Math.max(20, cardH - topP - padPx),
        };
        calBox = { x: cardX, y: cardY, w: cardW - pW, h: cardH };
      }
    }

    drawAdjustedPhoto(
      ctx,
      img,
      photoBox.x,
      photoBox.y,
      photoBox.w,
      photoBox.h,
      isFullBleed ? 0 : photoRadius,
      page
    );

    if (isFullBleed) {
      const grad = ctx.createLinearGradient(0, isCoverOrNotes ? cardY : calBox.y, 0, cardY + cardH);
      if (isCoverOrNotes) {
        grad.addColorStop(0, 'rgba(0,0,0,0.06)');
        grad.addColorStop(0.45, 'rgba(0,0,0,0.2)');
        grad.addColorStop(1, 'rgba(0,0,0,0.74)');
        ctx.fillStyle = grad;
        ctx.fillRect(cardX, cardY, cardW, cardH);
      } else {
        grad.addColorStop(0, 'rgba(10,12,16,0)');
        grad.addColorStop(0.28, 'rgba(10,12,16,0.58)');
        grad.addColorStop(1, 'rgba(10,12,16,0.88)');
        ctx.fillStyle = grad;
        ctx.fillRect(calBox.x, calBox.y, calBox.w, calBox.h);
      }
    }

    const minCalDim = Math.min(calBox.w, calBox.h);
    const displayFont = getDisplayFontFamily(config.fontStyle);
    const sansFont = '"Plus Jakarta Sans", -apple-system, sans-serif';
    const monoFont = '"JetBrains Mono", monospace';

    const titlePx = Math.max(18, Math.min(68, minCalDim * 0.118));
    const numPx = Math.max(13, Math.min(38, minCalDim * 0.064));
    const dayHdrPx = Math.max(11, Math.min(28, minCalDim * 0.045));
    const captionPx = Math.max(11, Math.min(26, minCalDim * 0.044));

    const padX = Math.max(20, calBox.w * 0.065);
    const padY = Math.max(16, calBox.h * 0.055);
    const topPad = !isFullBleed && isHorizontalSplit ? Math.max(padY, topHoleClearance + 8) : padY;

    const textMain = isFullBleed ? '#FFFFFF' : paper.textPrimary;
    const textSub = isFullBleed ? 'rgba(255,255,255,0.8)' : paper.textMuted;
    const borderCol = isFullBleed ? 'rgba(255,255,255,0.24)' : paper.gridBorder;
    const accentHoliday = isFullBleed ? '#FCA5A5' : config.accentColor;

    if (isNotes) {
      const box = isFullBleed ? calBox : calBox;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `600 ${Math.round(titlePx * 0.92)}px ${displayFont}`;
      ctx.fillStyle = textMain;
      ctx.fillText('Catatan', box.x + padX, box.y + topPad);

      ctx.textAlign = 'right';
      ctx.font = `400 ${Math.round(dayHdrPx * 1.1)}px ${monoFont}`;
      ctx.fillStyle = textSub;
      ctx.fillText(String(config.year), box.x + box.w - padX, box.y + topPad + titlePx * 0.12);

      // Subtle ruled note lines
      const linesTop = box.y + topPad + titlePx * 1.45;
      const linesBottom = box.y + box.h - padY - captionPx * 1.7;
      const lineCount = Math.max(4, Math.min(8, Math.floor((linesBottom - linesTop) / (titlePx * 0.85))));
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = Math.max(1, pxPerCm * 0.024);
      for (let i = 0; i < lineCount; i++) {
        const ly = linesTop + ((linesBottom - linesTop) * i) / Math.max(1, lineCount - 1);
        ctx.beginPath();
        ctx.moveTo(box.x + padX, ly);
        ctx.lineTo(box.x + box.w - padX, ly);
        ctx.stroke();
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.font = `400 ${Math.round(captionPx * 0.9)}px ${sansFont}`;
      ctx.fillStyle = textSub;
      ctx.fillText(
        page.caption || config.brandFooter || 'Ruang catatan penting',
        box.x + padX,
        box.y + box.h - padY + 2,
        box.w - padX * 2
      );
    } else if (isCover) {
      if (isFullBleed) {
        const cPadX = cardW * 0.05;
        const cPadY = cardH * 0.06;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';

        let curY = cardY + cardH - cPadY;
        if (config.coverSubtitle) {
          ctx.font = `400 ${Math.round(captionPx * 1.15)}px ${sansFont}`;
          ctx.fillStyle = 'rgba(255,255,255,0.86)';
          ctx.fillText(config.coverSubtitle, cardX + cPadX, curY);
          curY -= captionPx * 1.65;
        }

        ctx.font = `600 ${Math.round(titlePx * 1.28)}px ${displayFont}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(config.coverTitle || `Kalender Meja ${config.year}`, cardX + cPadX, curY);
        curY -= titlePx * 1.45;

        ctx.font = `600 ${Math.round(dayHdrPx * 1.15)}px ${monoFont}`;
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.fillText(String(config.year), cardX + cPadX, curY);
      } else {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `600 ${Math.round(dayHdrPx * 1.15)}px ${monoFont}`;
        ctx.fillStyle = config.accentColor;
        ctx.fillText(String(config.year), calBox.x + padX, calBox.y + topPad);

        ctx.textAlign = 'right';
        ctx.font = `400 ${Math.round(captionPx * 0.92)}px ${sansFont}`;
        ctx.fillStyle = paper.textMuted;
        ctx.fillText('12 Bulan', calBox.x + calBox.w - padX, calBox.y + topPad);

        const midY = calBox.y + calBox.h * 0.5;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${Math.round(titlePx * 1.18)}px ${displayFont}`;
        ctx.fillStyle = paper.textPrimary;
        ctx.fillText(
          config.coverTitle || `Kalender Meja ${config.year}`,
          calBox.x + padX,
          midY - captionPx * 0.5
        );

        if (config.coverSubtitle) {
          ctx.font = `400 ${Math.round(captionPx * 1.05)}px ${sansFont}`;
          ctx.fillStyle = paper.textMuted;
          ctx.fillText(config.coverSubtitle, calBox.x + padX, midY + titlePx * 0.85);
        }

        const footY = calBox.y + calBox.h - padY;
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = Math.max(1, pxPerCm * 0.03);
        ctx.beginPath();
        ctx.moveTo(calBox.x + padX, footY - captionPx * 1.4);
        ctx.lineTo(calBox.x + calBox.w - padX, footY - captionPx * 1.4);
        ctx.stroke();

        ctx.textBaseline = 'bottom';
        ctx.font = `400 ${Math.round(captionPx * 0.9)}px ${sansFont}`;
        ctx.fillStyle = paper.textMuted;
        ctx.fillText(config.brandFooter || 'Edisi Custom', calBox.x + padX, footY);
      }
    } else {
      const monthInfo = MONTHS_ID[page.monthIndex];
      const cells = buildMonthGrid(
        config.year,
        page.monthIndex,
        config.startOnMonday,
        config.showHolidays
      );
      const holidays = config.showHolidays ? getMonthHolidays(config.year, page.monthIndex) : [];
      const dayHeaders = config.startOnMonday ? DAYS_MON_FIRST : DAYS_SUN_FIRST;

      const headerY = calBox.y + topPad;
      const headerBottomY = headerY + titlePx * 1.25;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const numStr = String(page.monthIndex + 1).padStart(2, '0');
      ctx.font = `600 ${Math.round(dayHdrPx * 1.05)}px ${monoFont}`;
      ctx.fillStyle = accentHoliday;
      const numW = ctx.measureText(numStr).width;
      ctx.fillText(numStr, calBox.x + padX, headerY + titlePx * 0.9);

      ctx.font = `600 ${Math.round(titlePx)}px ${displayFont}`;
      ctx.fillStyle = textMain;
      ctx.fillText(monthInfo.full, calBox.x + padX + numW + titlePx * 0.32, headerY + titlePx * 0.9);

      ctx.textAlign = 'right';
      ctx.font = `400 ${Math.round(dayHdrPx * 1.15)}px ${monoFont}`;
      ctx.fillStyle = textSub;
      ctx.fillText(String(config.year), calBox.x + calBox.w - padX, headerY + titlePx * 0.9);

      ctx.strokeStyle = borderCol;
      ctx.lineWidth = Math.max(1, pxPerCm * 0.028);
      ctx.beginPath();
      ctx.moveTo(calBox.x + padX, headerBottomY);
      ctx.lineTo(calBox.x + calBox.w - padX, headerBottomY);
      ctx.stroke();

      const footerTopY = calBox.y + calBox.h - padY - captionPx * 1.35;
      ctx.beginPath();
      ctx.moveTo(calBox.x + padX, footerTopY);
      ctx.lineTo(calBox.x + calBox.w - padX, footerTopY);
      ctx.stroke();

      const gridX = calBox.x + padX;
      const gridW = calBox.w - padX * 2;
      const colW = gridW / 7;
      const dayRowY = headerBottomY + dayHdrPx * 1.25;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${Math.round(dayHdrPx)}px ${sansFont}`;
      dayHeaders.forEach((d, i) => {
        ctx.fillStyle = d === 'Min' ? accentHoliday : textSub;
        ctx.fillText(d, gridX + colW * (i + 0.5), dayRowY);
      });

      const rowsStartY = dayRowY + dayHdrPx * 1.1;
      const rowsH = Math.max(20, footerTopY - rowsStartY - dayHdrPx * 0.4);
      const numRows = cells.length / 7;
      const rowH = rowsH / numRows;

      cells.forEach((cell, idx) => {
        if (cell.day === null) return;
        const col = idx % 7;
        const row = Math.floor(idx / 7);
        const isRed = cell.isSunday || cell.isHoliday;
        ctx.font = `${cell.isHoliday ? 600 : 400} ${Math.round(numPx)}px ${monoFont}`;
        ctx.fillStyle = isRed ? accentHoliday : textMain;
        ctx.fillText(String(cell.day), gridX + colW * (col + 0.5), rowsStartY + rowH * (row + 0.5));
      });

      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.font = `400 ${Math.round(captionPx * 0.9)}px ${sansFont}`;
      ctx.fillStyle = textSub;
      const footText =
        holidays.length > 0
          ? `${holidays[0].day} ${holidays[0].name}${holidays.length > 1 ? ` · +${holidays.length - 1} libur` : ''}`
          : page.caption || config.brandFooter;
      ctx.fillText(footText, calBox.x + padX, calBox.y + calBox.h - padY + 2, gridW);
    }
  }

  // Punched Wire-O Holes or Wall Eyelet Grommet
  const isWall = config.calendarType === 'wall';
  const needsWireHoles = isWall
    ? config.wallBindingStyle === 'spiral-hanger'
    : config.bindingStyle === 'wire-o';

  if (showHoles && needsWireHoles) {
    const wireSpanCm = getSpineWireWidthCm(config);
    const wireCount = getWireCountForWidth(wireSpanCm);
    const wireSpanPx = Math.min(cardW, wireSpanCm * pxPerCm);
    const marginPx = wireSpanPx * 0.07;
    const innerSpanPx = wireSpanPx - marginPx * 2;
    const startX = cardX + (cardW - wireSpanPx) / 2 + marginPx;

    const holeW = pxPerCm * 0.34;
    const holeH = pxPerCm * 0.24;
    const holeY = cardY + pxPerCm * 0.28;
    const centerGapPx = isWall ? pxPerCm * 2.2 : 0;
    const midX = cardX + cardW / 2;

    for (let i = 0; i < wireCount; i++) {
      const centerX =
        wireCount === 1 ? midX : startX + (innerSpanPx * i) / (wireCount - 1);
      if (isWall && Math.abs(centerX - midX) < centerGapPx) continue;
      const hx = centerX - holeW / 2;
      drawRoundedRectPath(ctx, hx, holeY, holeW, holeH, holeH * 0.25);
      ctx.fillStyle = isWall ? '#1F2937' : (stand.secondaryHex ?? '#111827');
      ctx.fill();
    }

    // Center semi-circular hanger thumb-cut on wall spiral calendars
    if (isWall) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(midX, cardY, pxPerCm * 1.15, 0, Math.PI, false);
      ctx.closePath();
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
      ctx.restore();
    }
  } else if (showHoles && isWall && config.wallBindingStyle === 'mata-ayam') {
    const wire = WIRE_COLORS.find((w) => w.id === config.wireColorId) ?? WIRE_COLORS[0];
    const cx = cardX + cardW / 2;
    const cy = cardY + pxPerCm * 1.15;
    const outerR = Math.max(6, pxPerCm * 0.48);
    const innerR = outerR * 0.56;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = wire.hex;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, outerR * 0.14);
    ctx.strokeStyle = wire.secondaryHex ?? '#FFFFFF';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders a single calendar page onto a crisp offscreen canvas for 3D WebGL CanvasTexture mapping.
 */
export async function renderPageTextureCanvas(
  config: CalendarConfig,
  page: PageConfig,
  maxSidePx = 1200,
  showHoles = true,
  dimsOverride?: { widthCm: number; heightCm: number }
): Promise<HTMLCanvasElement> {
  const widthCm = dimsOverride?.widthCm ?? config.widthCm;
  const heightCm = dimsOverride?.heightCm ?? config.heightCm;
  const aspect = widthCm / heightCm;
  const w = aspect >= 1 ? maxSidePx : Math.round(maxSidePx * aspect);
  const h = aspect >= 1 ? Math.round(maxSidePx / aspect) : maxSidePx;
  const pxPerCm = w / widthCm;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(256, w);
  canvas.height = Math.max(256, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = await loadImageCached(page.image.src);
  drawCalendarFace(ctx, img, config, page, 0, 0, canvas.width, canvas.height, pxPerCm, showHoles);
  return canvas;
}

/**
 * Renders the stand front panel texture (subtle linen grain + optional embossed brand footer on the bottom lip).
 */
export function renderStandFrontCanvas(config: CalendarConfig): HTMLCanvasElement {
  const stand = STAND_COLORS.find((s) => s.id === config.standColorId) ?? STAND_COLORS[0];
  const isWood = config.bindingStyle === 'wood-block';
  const { maxWidthCm, maxHeightCm } = getMaxCalendarDimensions(config);
  const totalH = isWood ? 2.3 : maxHeightCm + config.standBaseCm;
  const w = 1024;
  const h = Math.max(128, Math.round((totalH / maxWidthCm) * w));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = stand.hex;
  ctx.fillRect(0, 0, w, h);

  // Subtle tactile linen or wood grain lines
  ctx.save();
  ctx.globalAlpha = isWood ? 0.08 : 0.04;
  ctx.fillStyle = '#000000';
  for (let y = 0; y < h; y += isWood ? 6 : 4) {
    ctx.fillRect(0, y, w, 1);
  }
  if (!isWood) {
    for (let x = 0; x < w; x += 6) {
      ctx.fillRect(x, 0, 1, h);
    }
  }
  ctx.restore();

  // Brand footer text on the lower visible lip
  if (config.brandFooter) {
    const lipFraction = isWood ? 1 : config.standBaseCm / totalH;
    const lipPx = h * lipFraction;
    if (lipPx >= 28) {
      const centerY = h - lipPx / 2;
      const fontSize = Math.max(16, Math.min(34, Math.round(lipPx * 0.34)));
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle =
        stand.id === 'warm-ivory' || stand.id === 'cool-gray'
          ? 'rgba(24,24,27,0.72)'
          : 'rgba(255,255,255,0.78)';
      ctx.fillText(config.brandFooter, w / 2, centerY, w * 0.88);
      ctx.restore();
    }
  }

  return canvas;
}

export function triggerDataUrlDownload(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function exportStudioMockupPng(
  config: CalendarConfig,
  page: PageConfig,
  dimsOverride?: { widthCm: number; heightCm: number }
): Promise<void> {
  const pageWcm = dimsOverride?.widthCm ?? config.widthCm;
  const pageHcm = dimsOverride?.heightCm ?? config.heightCm;
  const canvasW = 2400;
  const canvasH = 1650;
  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const backdrop = STUDIO_BACKDROPS.find((b) => b.id === config.backdropId) ?? STUDIO_BACKDROPS[0];
  const stand = STAND_COLORS.find((s) => s.id === config.standColorId) ?? STAND_COLORS[0];
  const wire = WIRE_COLORS.find((w) => w.id === config.wireColorId) ?? WIRE_COLORS[0];

  const isWall = config.calendarType === 'wall';

  if (!backdrop.isTransparent) {
    if (isWall) {
      // Clean studio architectural wall lighting gradient
      const wallGrad = ctx.createLinearGradient(0, 0, 0, canvasH);
      wallGrad.addColorStop(0, backdrop.exportTopHex);
      wallGrad.addColorStop(1, backdrop.exportBottomHex);
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, canvasW, canvasH);
    } else {
      const wallH = Math.round(canvasH * 0.66);
      const wallGrad = ctx.createLinearGradient(0, 0, 0, wallH);
      wallGrad.addColorStop(0, backdrop.exportTopHex);
      wallGrad.addColorStop(1, backdrop.exportBottomHex);
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, canvasW, wallH);

      const deskGrad = ctx.createLinearGradient(0, wallH, 0, canvasH);
      deskGrad.addColorStop(0, backdrop.exportDeskHex);
      deskGrad.addColorStop(1, backdrop.exportBottomHex);
      ctx.fillStyle = deskGrad;
      ctx.fillRect(0, wallH, canvasW, canvasH - wallH);
    }
  }

  const img = await loadImageCached(page.image.src);

  if (isWall) {
    const maxW = canvasW * 0.62;
    const maxH = canvasH * 0.78;
    const pxPerCm = Math.min(maxW / pageWcm, maxH / pageHcm);
    const cardW = Math.round(pageWcm * pxPerCm);
    const cardH = Math.round(pageHcm * pxPerCm);
    const cardX = Math.round((canvasW - cardW) / 2);
    const cardY = Math.round((canvasH - cardH) / 2 + 28);

    // Soft cast shadow onto the wall behind the hanging calendar
    ctx.save();
    ctx.shadowColor = backdrop.isDark ? 'rgba(0,0,0,0.62)' : 'rgba(15,23,42,0.28)';
    ctx.shadowBlur = 54;
    ctx.shadowOffsetX = 12;
    ctx.shadowOffsetY = 26;
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(cardX + 3, cardY + 3, cardW - 6, cardH + 4);
    ctx.restore();

    drawCalendarFace(ctx, img, config, page, cardX, cardY, cardW, cardH, pxPerCm, true);

    const midX = cardX + cardW / 2;

    if (config.wallBindingStyle === 'spiral-hanger') {
      const wireSpanCm = getSpineWireWidthCm(config);
      const wireCount = getWireCountForWidth(wireSpanCm);
      const wireSpanPx = Math.min(cardW, wireSpanCm * pxPerCm);
      const marginPx = wireSpanPx * 0.07;
      const innerSpanPx = wireSpanPx - marginPx * 2;
      const startX = cardX + (cardW - wireSpanPx) / 2 + marginPx;
      const loopW = pxPerCm * 0.42;
      const loopH = pxPerCm * 0.96;
      const strokeW = Math.max(4, pxPerCm * 0.11);
      const topY = cardY - pxPerCm * 0.5;
      const centerGapPx = pxPerCm * 2.2;

      // Center metallic wire hanger arch
      ctx.save();
      ctx.strokeStyle = wire.hex;
      ctx.lineWidth = Math.max(5, pxPerCm * 0.15);
      ctx.beginPath();
      ctx.moveTo(midX - pxPerCm * 1.8, cardY);
      ctx.quadraticCurveTo(midX, cardY - pxPerCm * 2.6, midX + pxPerCm * 1.8, cardY);
      ctx.stroke();
      ctx.restore();

      // Wall nail pin
      ctx.save();
      ctx.beginPath();
      ctx.arc(midX, cardY - pxPerCm * 1.35, Math.max(6, pxPerCm * 0.24), 0, Math.PI * 2);
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.restore();

      for (let i = 0; i < wireCount; i++) {
        const centerX =
          wireCount === 1 ? midX : startX + (innerSpanPx * i) / (wireCount - 1);
        if (Math.abs(centerX - midX) < centerGapPx) continue;
        const strands = [centerX - loopW / 2, centerX + loopW / 2 - strokeW];
        strands.forEach((sx) => {
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.32)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetX = 2;
          ctx.shadowOffsetY = 3;
          const grad = ctx.createLinearGradient(0, topY, 0, topY + loopH);
          grad.addColorStop(0, wire.secondaryHex ?? wire.hex);
          grad.addColorStop(0.45, wire.hex);
          grad.addColorStop(0.75, wire.secondaryHex ?? wire.hex);
          grad.addColorStop(1, wire.hex);
          drawRoundedRectPath(ctx, sx, topY, strokeW, loopH, strokeW / 2);
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.restore();
        });
      }
    } else if (config.wallBindingStyle === 'klep-seng') {
      const clampH = Math.max(24, pxPerCm * 1.25);
      // Center hanging loop tab above the metal clamp
      ctx.save();
      ctx.strokeStyle = wire.hex;
      ctx.lineWidth = Math.max(5, pxPerCm * 0.14);
      ctx.beginPath();
      ctx.arc(midX, cardY - clampH * 0.45, Math.max(12, pxPerCm * 0.52), Math.PI, 0, false);
      ctx.stroke();
      ctx.restore();

      // Metallic crimped tin bar across the top edge
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      const barGrad = ctx.createLinearGradient(0, cardY - 4, 0, cardY + clampH);
      barGrad.addColorStop(0, wire.secondaryHex ?? wire.hex);
      barGrad.addColorStop(0.42, wire.hex);
      barGrad.addColorStop(0.82, wire.secondaryHex ?? wire.hex);
      barGrad.addColorStop(1, wire.hex);
      drawRoundedRectPath(ctx, cardX - 8, cardY - 4, cardW + 16, clampH, 5);
      ctx.fillStyle = barGrad;
      ctx.fill();
      ctx.restore();
    } else {
      // Mata ayam wall nail pin
      ctx.save();
      ctx.beginPath();
      ctx.arc(midX, cardY + pxPerCm * 1.15, Math.max(6, pxPerCm * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.restore();
    }

    const slug = page.shortLabel.toLowerCase().replace(/\s+/g, '-');
    triggerDataUrlDownload(
      canvas.toDataURL('image/png'),
      `kalameja-dinding-${pageWcm}x${pageHcm}cm-${slug}-${config.year}.png`
    );
    return;
  }

  const isWood = config.bindingStyle === 'wood-block';
  const standHcm = isWood ? 2.3 : config.standBaseCm;
  const totalCmH = pageHcm + standHcm;
  const maxW = canvasW * 0.68;
  const maxH = canvasH * 0.72;
  const pxPerCm = Math.min(maxW / pageWcm, maxH / totalCmH);

  const cardW = Math.round(pageWcm * pxPerCm);
  const cardH = Math.round(pageHcm * pxPerCm);
  const standLipH = Math.round(standHcm * pxPerCm);
  const totalH = cardH + standLipH;

  const cardX = Math.round((canvasW - cardW) / 2);
  const cardY = Math.round((canvasH - totalH) / 2 + 24);

  ctx.save();
  const shadowGrad = ctx.createRadialGradient(
    canvasW / 2,
    cardY + totalH + 14,
    cardW * 0.1,
    canvasW / 2,
    cardY + totalH + 14,
    cardW * 0.62
  );
  shadowGrad.addColorStop(0, backdrop.isDark ? 'rgba(0,0,0,0.68)' : 'rgba(15,23,42,0.28)');
  shadowGrad.addColorStop(0.6, backdrop.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(15,23,42,0.09)');
  shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(canvasW / 2, cardY + totalH + 16, cardW * 0.58, pxPerCm * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (!isWood && (config.cameraAngle === 'left-34' || config.cameraAngle === 'right-34')) {
    const depth = Math.round(pxPerCm * 1.45);
    const isLeft = config.cameraAngle === 'left-34';
    ctx.save();
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(cardX + cardW - 6, cardY + 6);
      ctx.lineTo(cardX + cardW + depth * 0.25, cardY + 6);
      ctx.lineTo(cardX + cardW + depth, cardY + totalH - 6);
      ctx.lineTo(cardX + cardW - 6, cardY + totalH);
    } else {
      ctx.moveTo(cardX + 6, cardY + 6);
      ctx.lineTo(cardX - depth * 0.25, cardY + 6);
      ctx.lineTo(cardX - depth, cardY + totalH - 6);
      ctx.lineTo(cardX + 6, cardY + totalH);
    }
    ctx.closePath();
    ctx.fillStyle = stand.secondaryHex ?? stand.hex;
    ctx.fill();
    ctx.restore();
  }

  if (!isWood) {
    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.28)';
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 20;
    drawRoundedRectPath(ctx, cardX, cardY, cardW, totalH, 8);
    ctx.fillStyle = stand.hex;
    ctx.fill();
    ctx.restore();

    if (config.brandFooter && standLipH >= 36) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${Math.round(Math.min(28, standLipH * 0.3))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle =
        stand.id === 'warm-ivory' || stand.id === 'cool-gray'
          ? 'rgba(24,24,27,0.68)'
          : 'rgba(255,255,255,0.74)';
      ctx.fillText(config.brandFooter, cardX + cardW / 2, cardY + cardH + standLipH / 2);
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.34)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 18;
    drawRoundedRectPath(ctx, cardX - 10, cardY + cardH - 10, cardW + 20, standLipH + 14, 10);
    const wGrad = ctx.createLinearGradient(0, cardY + cardH - 10, 0, cardY + totalH + 4);
    wGrad.addColorStop(0, stand.hex);
    wGrad.addColorStop(1, stand.secondaryHex ?? stand.hex);
    ctx.fillStyle = wGrad;
    ctx.fill();
    ctx.restore();

    if (config.brandFooter) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${Math.round(Math.min(28, standLipH * 0.3))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillText(config.brandFooter, cardX + cardW / 2, cardY + cardH + standLipH / 2 + 2);
      ctx.restore();
    }
  }

  if (!isWood) {
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(cardX + 4, cardY + 3, cardW - 8, cardH + 6);
  }

  drawCalendarFace(ctx, img, config, page, cardX, cardY, cardW, cardH, pxPerCm, true);

  if (config.bindingStyle === 'wire-o') {
    const wireSpanCm = getSpineWireWidthCm(config);
    const wireCount = getWireCountForWidth(wireSpanCm);
    const wireSpanPx = Math.min(cardW, wireSpanCm * pxPerCm);
    const marginPx = wireSpanPx * 0.07;
    const innerSpanPx = wireSpanPx - marginPx * 2;
    const startX = cardX + (cardW - wireSpanPx) / 2 + marginPx;
    const loopW = pxPerCm * 0.42;
    const loopH = pxPerCm * 0.96;
    const strokeW = Math.max(4, pxPerCm * 0.11);
    const topY = cardY - pxPerCm * 0.5;

    for (let i = 0; i < wireCount; i++) {
      const centerX =
        wireCount === 1 ? cardX + cardW / 2 : startX + (innerSpanPx * i) / (wireCount - 1);
      const strands = [centerX - loopW / 2, centerX + loopW / 2 - strokeW];
      strands.forEach((sx) => {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.32)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 3;
        const grad = ctx.createLinearGradient(0, topY, 0, topY + loopH);
        grad.addColorStop(0, wire.secondaryHex ?? wire.hex);
        grad.addColorStop(0.45, wire.hex);
        grad.addColorStop(0.75, wire.secondaryHex ?? wire.hex);
        grad.addColorStop(1, wire.hex);
        drawRoundedRectPath(ctx, sx, topY, strokeW, loopH, strokeW / 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      });
    }
  }

  const slug = page.shortLabel.toLowerCase().replace(/\s+/g, '-');
  triggerDataUrlDownload(
    canvas.toDataURL('image/png'),
    `kalameja-mockup-${pageWcm}x${pageHcm}cm-${slug}-${config.year}.png`
  );
}

export async function exportFlatPrintPng(
  config: CalendarConfig,
  page: PageConfig,
  dimsOverride?: { widthCm: number; heightCm: number }
): Promise<void> {
  const pageWcm = dimsOverride?.widthCm ?? config.widthCm;
  const pageHcm = dimsOverride?.heightCm ?? config.heightCm;
  const pxPerCm = 110;
  const w = Math.round(pageWcm * pxPerCm);
  const h = Math.round(pageHcm * pxPerCm);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const img = await loadImageCached(page.image.src);
  drawCalendarFace(ctx, img, config, page, 0, 0, w, h, pxPerCm, false);

  const slug = page.shortLabel.toLowerCase().replace(/\s+/g, '-');
  triggerDataUrlDownload(
    canvas.toDataURL('image/png'),
    `kalameja-cetak-${pageWcm}x${pageHcm}cm-${slug}-${config.year}.png`
  );
}
