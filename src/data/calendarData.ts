import type {
  BackdropPreset,
  CalendarConfig,
  CalendarSheet,
  ColorSwatch,
  ImageAdjustments,
  PageConfig,
  PaperTheme,
  PrintSides,
  SizePreset,
} from '../types/calendar';

export const SAMPLE_PHOTOS = [
  {
    id: 'mountain',
    label: 'Pagi Pegunungan',
    src: '/src/assets/images/sample_mountain_mist_1795673872563.jpg',
  },
  {
    id: 'botanical',
    label: 'Botani Studio',
    src: '/src/assets/images/sample_botanical_studio_1795673872836.jpg',
  },
  {
    id: 'arch',
    label: 'Arsitektur Minimal',
    src: '/src/assets/images/sample_modern_arch_1795673873598.jpg',
  },
  {
    id: 'coastal',
    label: 'Pantai Senja',
    src: '/src/assets/images/sample_coastal_calm_1795673874205.jpg',
  },
] as const;

export const SIZE_PRESETS: SizePreset[] = [
  {
    id: 'a5-landscape',
    label: 'A5 Lanskap',
    shortDesc: '21 × 15 cm',
    widthCm: 21,
    heightCm: 15,
    standBaseCm: 2.2,
    recommendedLayout: 'split-left',
  },
  {
    id: 'a5-portrait',
    label: 'A5 Potret',
    shortDesc: '15 × 21 cm',
    widthCm: 15,
    heightCm: 21,
    standBaseCm: 2.4,
    recommendedLayout: 'top-photo',
  },
  {
    id: 'a6-mini',
    label: 'A6 Mini',
    shortDesc: '15 × 10.5 cm',
    widthCm: 15,
    heightCm: 10.5,
    standBaseCm: 1.8,
    recommendedLayout: 'split-left',
  },
  {
    id: 'square-15',
    label: 'Persegi',
    shortDesc: '15 × 15 cm',
    widthCm: 15,
    heightCm: 15,
    standBaseCm: 2.0,
    recommendedLayout: 'top-photo',
  },
  {
    id: 'dl-slim',
    label: 'Slim Panorama',
    shortDesc: '21 × 10 cm',
    widthCm: 21,
    heightCm: 10,
    standBaseCm: 1.6,
    recommendedLayout: 'split-left',
  },
];

export const WALL_SIZE_PRESETS: SizePreset[] = [
  {
    id: 'wall-a3',
    label: 'A3+ Standar',
    shortDesc: '32 × 48 cm',
    widthCm: 32,
    heightCm: 48,
    standBaseCm: 0,
    recommendedLayout: 'top-photo',
  },
  {
    id: 'wall-38x54',
    label: 'Besar 38×54',
    shortDesc: '38 × 54 cm',
    widthCm: 38,
    heightCm: 54,
    standBaseCm: 0,
    recommendedLayout: 'top-photo',
  },
  {
    id: 'wall-a4',
    label: 'A4 Ringkas',
    shortDesc: '21 × 30 cm',
    widthCm: 21,
    heightCm: 30,
    standBaseCm: 0,
    recommendedLayout: 'top-photo',
  },
  {
    id: 'wall-32x45',
    label: 'Poster 32×45',
    shortDesc: '32 × 45 cm',
    widthCm: 32,
    heightCm: 45,
    standBaseCm: 0,
    recommendedLayout: 'top-photo',
  },
  {
    id: 'wall-44x64',
    label: 'Jumbo 44×64',
    shortDesc: '44 × 64 cm',
    widthCm: 44,
    heightCm: 64,
    standBaseCm: 0,
    recommendedLayout: 'top-photo',
  },
];

export const SHEET_COUNT_PRESETS = [
  { count: 6, label: '6 Lbr', hint: '12 sisi' },
  { count: 7, label: '7 Lbr', hint: 'Standar 2 sisi' },
  { count: 8, label: '8 Lbr', hint: '16 sisi' },
  { count: 13, label: '13 Lbr', hint: 'Standar 1 sisi' },
] as const;

export const WALL_SHEET_COUNT_PRESETS = [
  { count: 1, label: '1 Lbr', hint: 'Poster 12 bln' },
  { count: 4, label: '4 Lbr', hint: 'Triwulan' },
  { count: 6, label: '6 Lbr', hint: '2 bln / lbr' },
  { count: 12, label: '12 Lbr', hint: 'Bulanan' },
] as const;

export const MONTHS_ID = [
  { full: 'Januari', short: 'Jan' },
  { full: 'Februari', short: 'Feb' },
  { full: 'Maret', short: 'Mar' },
  { full: 'April', short: 'Apr' },
  { full: 'Mei', short: 'Mei' },
  { full: 'Juni', short: 'Jun' },
  { full: 'Juli', short: 'Jul' },
  { full: 'Agustus', short: 'Agu' },
  { full: 'September', short: 'Sep' },
  { full: 'Oktober', short: 'Okt' },
  { full: 'November', short: 'Nov' },
  { full: 'Desember', short: 'Des' },
] as const;

export const PAGE_ROLE_OPTIONS: Array<{ monthIndex: number; label: string; shortLabel: string }> = [
  { monthIndex: -1, label: 'Sampul Depan', shortLabel: 'Sampul' },
  ...MONTHS_ID.map((m, i) => ({ monthIndex: i, label: m.full, shortLabel: m.short })),
  { monthIndex: -2, label: 'Halaman Penutup / Catatan', shortLabel: 'Penutup' },
];

export const DAYS_SUN_FIRST = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
export const DAYS_MON_FIRST = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;

export const WIRE_COLORS: ColorSwatch[] = [
  { id: 'black', label: 'Hitam Matte', hex: '#232529', secondaryHex: '#525760' },
  { id: 'white', label: 'Putih Bersih', hex: '#E8EAEE', secondaryHex: '#FFFFFF' },
  { id: 'silver', label: 'Perak Chrome', hex: '#9FA6B2', secondaryHex: '#E5E8EE' },
  { id: 'gold', label: 'Emas Satin', hex: '#C69F4E', secondaryHex: '#F3DF9F' },
  { id: 'copper', label: 'Tembaga', hex: '#B46B46', secondaryHex: '#E7B08F' },
];

export const STAND_COLORS: ColorSwatch[] = [
  { id: 'linen-black', label: 'Linen Hitam', hex: '#24262B', secondaryHex: '#17191D' },
  { id: 'kraft', label: 'Kraft Natural', hex: '#B58E65', secondaryHex: '#936F4A' },
  { id: 'warm-ivory', label: 'Gading Linen', hex: '#E6E2D8', secondaryHex: '#CFC9BC' },
  { id: 'slate-navy', label: 'Biru Navy', hex: '#1E2D45', secondaryHex: '#131E30' },
  { id: 'cool-gray', label: 'Abu Board', hex: '#8E94A0', secondaryHex: '#707682' },
  { id: 'oak-wood', label: 'Kayu Oak', hex: '#C29668', secondaryHex: '#9A7248' },
];

export const PAPER_THEMES: PaperTheme[] = [
  {
    id: 'pure-white',
    label: 'Art Carton Putih',
    surface: '#FFFFFF',
    textPrimary: '#18181B',
    textMuted: '#64748B',
    gridBorder: '#E5E7EB',
    isDark: false,
  },
  {
    id: 'warm-ivory',
    label: 'BW Gading',
    surface: '#FAF8F3',
    textPrimary: '#24201B',
    textMuted: '#78716C',
    gridBorder: '#E7E2D8',
    isDark: false,
  },
  {
    id: 'cool-mist',
    label: 'Abu Halus',
    surface: '#F4F6F8',
    textPrimary: '#0F172A',
    textMuted: '#64748B',
    gridBorder: '#DDE2EA',
    isDark: false,
  },
  {
    id: 'charcoal',
    label: 'Hitam Elegan',
    surface: '#1A1C20',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    gridBorder: '#2D3139',
    isDark: true,
  },
];

export const ACCENT_COLORS: ColorSwatch[] = [
  { id: 'crimson', label: 'Merah Cetak', hex: '#DC2626' },
  { id: 'cobalt', label: 'Biru Kobalt', hex: '#1D4ED8' },
  { id: 'forest', label: 'Hijau Pinus', hex: '#15803D' },
  { id: 'amber', label: 'Kuning Oker', hex: '#B45309' },
  { id: 'ink', label: 'Hitam Tinta', hex: '#18181B' },
];

export const STUDIO_BACKDROPS: BackdropPreset[] = [
  {
    id: 'studio-light',
    label: 'Studio Terang',
    bgCss: 'linear-gradient(180deg, #ECEFF4 0%, #E2E6EE 66%, #D7DCE6 66%, #E3E7EF 100%)',
    deskCss: '#DDE2EB',
    exportTopHex: '#ECEFF4',
    exportBottomHex: '#E2E6EE',
    exportDeskHex: '#D8DDE7',
  },
  {
    id: 'minimal-white',
    label: 'Putih Bersih',
    bgCss: 'linear-gradient(180deg, #FAFAFA 0%, #F3F4F6 66%, #ECEEF2 66%, #F6F7F9 100%)',
    deskCss: '#EFEFF3',
    exportTopHex: '#FAFAFA',
    exportBottomHex: '#F3F4F6',
    exportDeskHex: '#EAECEF',
  },
  {
    id: 'warm-oak',
    label: 'Meja Kayu',
    bgCss: 'linear-gradient(180deg, #F0EDE8 0%, #E6E0D7 66%, #D4BEA4 66%, #C3A889 100%)',
    deskCss: '#CEB69A',
    exportTopHex: '#F0EDE8',
    exportBottomHex: '#E6E0D7',
    exportDeskHex: '#CCAFA0',
  },
  {
    id: 'dark-studio',
    label: 'Studio Gelap',
    bgCss: 'linear-gradient(180deg, #1E222B 0%, #151820 66%, #101319 66%, #181C24 100%)',
    deskCss: '#141820',
    exportTopHex: '#1E222B',
    exportBottomHex: '#151820',
    exportDeskHex: '#101319',
    isDark: true,
  },
  {
    id: 'transparent',
    label: 'Transparan',
    bgCss: 'transparent',
    deskCss: 'transparent',
    exportTopHex: 'transparent',
    exportBottomHex: 'transparent',
    exportDeskHex: 'transparent',
    isTransparent: true,
  },
];

export const DEFAULT_IMAGE_ADJUSTMENTS = (src: string): ImageAdjustments => ({
  src,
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
});

const DEFAULT_CAPTIONS = [
  'Mulai tahun dengan rencana yang jernih dan terukur.',
  'Setiap detail kecil membentuk karya besar.',
  'Fokus pada kemajuan, bukan sekadar kesibukan.',
  'Ruang kerja rapi membantu pikiran tetap tenang.',
  'Langkah konsisten lebih kuat daripada rencana sempurna.',
  'Jeda sejenak untuk melihat arah perjalanan.',
  'Pertengahan tahun yang segar untuk target baru.',
  'Rayakan setiap pencapaian kecil bersama tim.',
  'Kualitas lahir dari kebiasaan yang dijaga setiap hari.',
  'Menyusun prioritas untuk kuartal terbaik.',
  'Refleksi dan persiapan menuju babak berikutnya.',
  'Menutup tahun dengan syukur dan catatan manis.',
];

function makePageForSeq(id: string, seqIndex: number, photoOffset = 0): PageConfig {
  const sample = SAMPLE_PHOTOS[(seqIndex + photoOffset) % SAMPLE_PHOTOS.length];

  if (seqIndex === 0) {
    return {
      id,
      monthIndex: -1,
      label: 'Sampul Depan',
      shortLabel: 'Sampul',
      caption: 'Edisi Meja Custom',
      image: DEFAULT_IMAGE_ADJUSTMENTS(sample.src),
    };
  }

  if (seqIndex >= 1 && seqIndex <= 12) {
    const mIdx = seqIndex - 1;
    return {
      id,
      monthIndex: mIdx,
      label: MONTHS_ID[mIdx].full,
      shortLabel: MONTHS_ID[mIdx].short,
      caption: DEFAULT_CAPTIONS[mIdx],
      image: DEFAULT_IMAGE_ADJUSTMENTS(sample.src),
    };
  }

  return {
    id,
    monthIndex: -2,
    label: 'Penutup & Catatan',
    shortLabel: 'Penutup',
    caption: 'Ruang catatan penting & kontak tim Anda.',
    image: DEFAULT_IMAGE_ADJUSTMENTS(sample.src),
  };
}

/**
 * Generates initial CalendarSheet array for a given sheetCount and printSides.
 * For 7 sheets + double-sided (standard Indonesian duplex desk calendar):
 *   Sheet 1: Front = Sampul, Back = Januari
 *   Sheet 2: Front = Februari, Back = Maret
 *   ...
 *   Sheet 7: Front = Desember, Back = Penutup & Catatan
 */
export function createInitialSheets(
  sheetCount = 7,
  printSides: PrintSides = 'double'
): CalendarSheet[] {
  const sheets: CalendarSheet[] = [];
  for (let i = 0; i < sheetCount; i++) {
    const sheetNum = i + 1;
    if (printSides === 'double') {
      const frontSeq = i * 2;
      const backSeq = i * 2 + 1;
      sheets.push({
        id: `sheet-${sheetNum}`,
        sheetNumber: sheetNum,
        front: makePageForSeq(`s-${sheetNum}-front`, frontSeq, 0),
        back: makePageForSeq(`s-${sheetNum}-back`, backSeq, 1),
      });
    } else {
      sheets.push({
        id: `sheet-${sheetNum}`,
        sheetNumber: sheetNum,
        front: makePageForSeq(`s-${sheetNum}-front`, i, 0),
        back: makePageForSeq(`s-${sheetNum}-back`, i + 1, 2),
      });
    }
  }
  return sheets;
}

/**
 * Resizes the sheets array while preserving all existing user-uploaded images and edits.
 */
export function resizeSheetsPreservingEdits(
  existing: CalendarSheet[],
  targetCount: number,
  printSides: PrintSides
): CalendarSheet[] {
  const clamped = Math.max(1, Math.min(16, targetCount));
  if (existing.length >= clamped) {
    return existing.slice(0, clamped);
  }
  const next = [...existing];
  for (let i = existing.length; i < clamped; i++) {
    const sheetNum = i + 1;
    const frontSeq = printSides === 'double' ? i * 2 : i;
    const backSeq = printSides === 'double' ? i * 2 + 1 : i + 1;
    next.push({
      id: `sheet-${sheetNum}`,
      sheetNumber: sheetNum,
      front: makePageForSeq(`s-${sheetNum}-front`, frontSeq, 0),
      back: makePageForSeq(`s-${sheetNum}-back`, backSeq, 1),
    });
  }
  return next;
}

export const INITIAL_CONFIG: CalendarConfig = {
  calendarType: 'desk',
  designMode: 'builder',
  previewMode: '3d',
  printSides: 'double',
  sheetCount: 7,
  presetId: 'a5-landscape',
  widthCm: 21,
  heightCm: 15,
  standBaseCm: 2.2,
  customCoverSize: false,
  frontCoverWidthCm: 21,
  frontCoverHeightCm: 12,
  backCoverWidthCm: 21,
  backCoverHeightCm: 15,
  layout: 'split-left',
  photoRatio: 54,
  photoPaddingMm: 0,
  photoRadiusPx: 0,
  fontStyle: 'modern',
  year: 2027,
  startOnMonday: false,
  showHolidays: true,
  coverTitle: 'Kalender Meja 2027',
  coverSubtitle: 'Koleksi Studio & Catatan Harian',
  brandFooter: 'KalaMeja Studio · Edisi 2027',
  accentColor: '#DC2626',
  bindingStyle: 'wire-o',
  wallBindingStyle: 'spiral-hanger',
  wireColorId: 'black',
  standColorId: 'linen-black',
  paperThemeId: 'pure-white',
  cameraAngle: 'left-34',
  backdropId: 'studio-light',
  showRulers: true,
};

// Fixed + key Indonesian national holidays by year (month is 0-indexed)
const HOLIDAYS_BY_YEAR: Record<number, Record<string, string>> = {
  2025: {
    '0-1': 'Tahun Baru Masehi',
    '0-27': 'Isra Mikraj',
    '0-29': 'Tahun Baru Imlek',
    '2-29': 'Hari Suci Nyepi',
    '2-31': 'Idulfitri 1446 H',
    '3-1': 'Idulfitri 1446 H',
    '3-18': 'Wafat Yesus Kristus',
    '4-1': 'Hari Buruh',
    '4-12': 'Hari Raya Waisak',
    '4-29': 'Kenaikan Yesus Kristus',
    '5-1': 'Hari Lahir Pancasila',
    '5-6': 'Iduladha 1446 H',
    '5-27': 'Tahun Baru Islam',
    '7-17': 'Hari Kemerdekaan RI',
    '8-5': 'Maulid Nabi Muhammad',
    '11-25': 'Hari Raya Natal',
  },
  2026: {
    '0-1': 'Tahun Baru Masehi',
    '0-16': 'Isra Mikraj',
    '1-17': 'Tahun Baru Imlek',
    '2-19': 'Hari Suci Nyepi',
    '2-20': 'Idulfitri 1447 H',
    '2-21': 'Idulfitri 1447 H',
    '3-3': 'Wafat Yesus Kristus',
    '4-1': 'Hari Buruh',
    '4-14': 'Kenaikan Yesus Kristus',
    '4-27': 'Iduladha 1447 H',
    '4-31': 'Hari Raya Waisak',
    '5-1': 'Hari Lahir Pancasila',
    '5-16': 'Tahun Baru Islam',
    '7-17': 'Hari Kemerdekaan RI',
    '7-25': 'Maulid Nabi Muhammad',
    '11-25': 'Hari Raya Natal',
  },
  2027: {
    '0-1': 'Tahun Baru Masehi',
    '0-5': 'Isra Mikraj',
    '1-6': 'Tahun Baru Imlek',
    '2-9': 'Hari Suci Nyepi',
    '2-10': 'Idulfitri 1448 H',
    '2-11': 'Idulfitri 1448 H',
    '2-26': 'Wafat Yesus Kristus',
    '4-1': 'Hari Buruh',
    '4-6': 'Kenaikan Yesus Kristus',
    '4-17': 'Iduladha 1448 H',
    '4-20': 'Hari Raya Waisak',
    '5-1': 'Hari Lahir Pancasila',
    '5-6': 'Tahun Baru Islam',
    '7-15': 'Maulid Nabi Muhammad',
    '7-17': 'Hari Kemerdekaan RI',
    '11-25': 'Hari Raya Natal',
  },
  2028: {
    '0-1': 'Tahun Baru Masehi',
    '0-26': 'Tahun Baru Imlek',
    '1-27': 'Idulfitri 1449 H',
    '1-28': 'Idulfitri 1449 H',
    '2-26': 'Hari Suci Nyepi',
    '3-14': 'Wafat Yesus Kristus',
    '4-1': 'Hari Buruh',
    '4-5': 'Iduladha 1449 H',
    '4-9': 'Hari Raya Waisak',
    '4-25': 'Kenaikan Yesus Kristus',
    '5-1': 'Hari Lahir Pancasila',
    '7-17': 'Hari Kemerdekaan RI',
    '11-25': 'Hari Raya Natal',
  },
};

export function getMonthHolidays(year: number, monthIndex: number): Array<{ day: number; name: string }> {
  const yearMap = HOLIDAYS_BY_YEAR[year];
  const fallbackFixed: Record<string, string> = {
    '0-1': 'Tahun Baru Masehi',
    '4-1': 'Hari Buruh',
    '5-1': 'Hari Lahir Pancasila',
    '7-17': 'Hari Kemerdekaan RI',
    '11-25': 'Hari Raya Natal',
  };
  const source = yearMap || fallbackFixed;
  const list: Array<{ day: number; name: string }> = [];
  for (const [key, name] of Object.entries(source)) {
    const [mStr, dStr] = key.split('-');
    if (Number(mStr) === monthIndex) {
      list.push({ day: Number(dStr), name });
    }
  }
  return list.sort((a, b) => a.day - b.day);
}

export interface CalendarCell {
  day: number | null;
  isSunday: boolean;
  isHoliday: boolean;
  holidayName?: string;
}

export function buildMonthGrid(
  year: number,
  monthIndex: number,
  startOnMonday: boolean,
  showHolidays: boolean
): CalendarCell[] {
  const firstDate = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const rawFirstDow = firstDate.getDay();
  const leadingBlanks = startOnMonday ? (rawFirstDow === 0 ? 6 : rawFirstDow - 1) : rawFirstDow;

  const holidays = showHolidays ? getMonthHolidays(year, monthIndex) : [];
  const holidayMap = new Map(holidays.map((h) => [h.day, h.name]));

  const cells: CalendarCell[] = [];
  for (let i = 0; i < leadingBlanks; i++) {
    cells.push({ day: null, isSunday: false, isHoliday: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, monthIndex, d).getDay();
    const holidayName = holidayMap.get(d);
    cells.push({
      day: d,
      isSunday: dow === 0,
      isHoliday: Boolean(holidayName),
      holidayName,
    });
  }
  const totalSlots = cells.length <= 35 ? 35 : 42;
  while (cells.length < totalSlots) {
    cells.push({ day: null, isSunday: false, isHoliday: false });
  }
  return cells;
}

export function cmToPx300Dpi(cm: number): number {
  return Math.round((cm / 2.54) * 300);
}

export function buildCssFilter(img: ImageAdjustments): string {
  let b = img.brightness;
  let c = img.contrast;
  let s = img.saturation;
  let sepia = 0;

  if (img.filterPreset === 'warm') {
    sepia = 22;
    s = Math.round(s * 1.08);
  } else if (img.filterPreset === 'mono') {
    s = 0;
    c = Math.round(c * 1.08);
  } else if (img.filterPreset === 'muted') {
    s = Math.round(s * 0.72);
    c = Math.round(c * 0.94);
    b = Math.round(b * 1.03);
  } else if (img.filterPreset === 'crisp') {
    c = Math.round(c * 1.15);
    s = Math.round(s * 1.14);
  }

  return `brightness(${b}%) contrast(${c}%) saturate(${s}%)${sepia > 0 ? ` sepia(${sepia}%)` : ''}`;
}

export function getWireCountForWidth(widthCm: number): number {
  return Math.max(6, Math.min(28, Math.round(widthCm * 0.65)));
}

export function getSheetTabLabel(
  sheetIndex: number,
  totalSheets: number,
  printSides: PrintSides
): string {
  if (sheetIndex === 0) return 'Cover Depan';
  if (totalSheets >= 2 && sheetIndex === totalSheets - 1) return 'Cover Belakang';
  if (printSides === 'double') {
    const startPage = sheetIndex * 2 - 1;
    const endPage = sheetIndex * 2;
    return `Hal ${startPage}-${endPage}`;
  }
  return `Hal ${sheetIndex}`;
}

export function getSlotPageTag(
  sheetIndex: number,
  totalSheets: number,
  side: 'front' | 'back',
  printSides: PrintSides
): string {
  if (sheetIndex === 0 && side === 'front') return 'Cover Depan';
  if (totalSheets >= 2 && sheetIndex === totalSheets - 1 && side === 'back') return 'Cover Belakang';
  if (printSides === 'double') {
    if (sheetIndex === 0 && side === 'back') return 'Hal 1 (Balik Cover)';
    const pageNum = side === 'front' ? sheetIndex * 2 - 1 : sheetIndex * 2;
    return `Hal ${pageNum}`;
  }
  if (totalSheets >= 2 && sheetIndex === totalSheets - 1 && side === 'front') return 'Cover Belakang';
  return `Hal ${sheetIndex}`;
}

export interface SheetDimensionsInfo {
  category: 'front-cover' | 'inner' | 'back-cover';
  categoryLabel: string;
  widthCm: number;
  heightCm: number;
}

export function getSheetDimensions(
  config: CalendarConfig,
  sheetIndex: number,
  totalSheets: number
): SheetDimensionsInfo {
  const isFrontCover = sheetIndex === 0;
  const isBackCover = totalSheets >= 2 && sheetIndex === totalSheets - 1;

  if (isFrontCover) {
    return {
      category: 'front-cover',
      categoryLabel: 'Cover Depan',
      widthCm: config.customCoverSize ? config.frontCoverWidthCm : config.widthCm,
      heightCm: config.customCoverSize ? config.frontCoverHeightCm : config.heightCm,
    };
  }

  if (isBackCover) {
    return {
      category: 'back-cover',
      categoryLabel: 'Cover Belakang',
      widthCm: config.customCoverSize ? config.backCoverWidthCm : config.widthCm,
      heightCm: config.customCoverSize ? config.backCoverHeightCm : config.heightCm,
    };
  }

  const startPage = config.printSides === 'double' ? sheetIndex * 2 - 1 : sheetIndex;
  const endPage = config.printSides === 'double' ? sheetIndex * 2 : sheetIndex;
  return {
    category: 'inner',
    categoryLabel:
      config.printSides === 'double' ? `Hal ${startPage}-${endPage}` : `Hal ${startPage}`,
    widthCm: config.widthCm,
    heightCm: config.heightCm,
  };
}

export function getMaxCalendarDimensions(config: CalendarConfig): {
  maxWidthCm: number;
  maxHeightCm: number;
} {
  if (!config.customCoverSize) {
    return { maxWidthCm: config.widthCm, maxHeightCm: config.heightCm };
  }
  const hasBackCover = config.sheetCount >= 2;
  return {
    maxWidthCm: Math.max(
      config.widthCm,
      config.frontCoverWidthCm,
      hasBackCover ? config.backCoverWidthCm : config.widthCm
    ),
    maxHeightCm: Math.max(
      config.heightCm,
      config.frontCoverHeightCm,
      hasBackCover ? config.backCoverHeightCm : config.heightCm
    ),
  };
}
