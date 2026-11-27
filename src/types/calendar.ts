export type CalendarType = 'desk' | 'wall';

export type SizePresetId =
  | 'a5-landscape'
  | 'a5-portrait'
  | 'a6-mini'
  | 'square-15'
  | 'dl-slim'
  | 'wall-a3'
  | 'wall-38x54'
  | 'wall-a4'
  | 'wall-32x45'
  | 'wall-44x64'
  | 'custom';

export interface SizePreset {
  id: SizePresetId;
  label: string;
  shortDesc: string;
  widthCm: number;
  heightCm: number;
  standBaseCm: number;
  recommendedLayout: LayoutMode;
}

export type DesignMode = 'builder' | 'ready-artwork';

export type PreviewMode = '3d' | '2d';

export type PrintSides = 'single' | 'double';

export type SheetSide = 'front' | 'back';

export type SheetCategory = 'front-cover' | 'inner' | 'back-cover';

export type LayoutMode = 'split-left' | 'split-right' | 'top-photo' | 'full-bleed';

export type FontStyle = 'modern' | 'editorial' | 'mono';

export type BindingStyle = 'wire-o' | 'wood-block' | 'tent-fold';

export type WallBindingStyle = 'spiral-hanger' | 'klep-seng' | 'mata-ayam';

export type CameraAngle = 'front' | 'left-34' | 'right-34' | 'back' | 'top' | 'flat';

export type ImageFilterPreset = 'none' | 'warm' | 'mono' | 'muted' | 'crisp';

export type ImageFitMode = 'cover' | 'contain';

export type InspectorTab = 'ukuran' | 'gambar' | 'desain' | 'fisik';

export type WorkspaceView = 'studio' | 'overview' | 'specs' | 'jobs';

export type JobStatus = 'draft' | 'review' | 'approved' | 'printing' | 'done';

export interface MockupJobRecord {
  id: string;
  ownerId: string;
  title: string;
  clientName: string;
  notes: string;
  status: JobStatus;
  calendarType: CalendarType;
  sheetCount: number;
  printSides: PrintSides;
  dimensionsLabel: string;
  thumbnail: string;
  config: CalendarConfig;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StagedUploadItem {
  id: string;
  src: string;
  fileName: string;
  naturalWidth: number;
  naturalHeight: number;
  sizeBytes: number;
}

export interface ImageAdjustments {
  src: string;
  fileName?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  fit: ImageFitMode;
  zoom: number; // 0.5 to 2.5
  offsetX: number; // -100 to 100 (%)
  offsetY: number; // -100 to 100 (%)
  rotation: number; // -180 to 180 (deg)
  flipX: boolean;
  brightness: number; // 60 to 140 (%)
  contrast: number; // 60 to 140 (%)
  saturation: number; // 0 to 160 (%)
  filterPreset: ImageFilterPreset;
}

export interface PageConfig {
  id: string;
  /** -1 = Cover, 0..11 = Jan..Dec, -2 = Back Cover / Notes */
  monthIndex: number;
  label: string;
  shortLabel: string;
  caption: string;
  image: ImageAdjustments;
}

export interface CalendarSheet {
  id: string;
  sheetNumber: number; // 1-indexed
  front: PageConfig;
  back: PageConfig;
}

export interface PaperTheme {
  id: string;
  label: string;
  surface: string;
  textPrimary: string;
  textMuted: string;
  gridBorder: string;
  isDark: boolean;
}

export interface ColorSwatch {
  id: string;
  label: string;
  hex: string;
  secondaryHex?: string;
}

export interface BackdropPreset {
  id: string;
  label: string;
  bgCss: string;
  deskCss: string;
  exportTopHex: string;
  exportBottomHex: string;
  exportDeskHex: string;
  isTransparent?: boolean;
  isDark?: boolean;
}

export interface CalendarConfig {
  calendarType: CalendarType;
  designMode: DesignMode;
  previewMode: PreviewMode;

  // Sheet & duplex settings
  printSides: PrintSides;
  sheetCount: number; // 1 to 16 sheets

  // Size & physical geometry (Inner sheets)
  presetId: SizePresetId;
  widthCm: number;
  heightCm: number;
  standBaseCm: number;

  // Independent Cover sizes (Front cover = Sheet 1, Back cover = Last sheet)
  customCoverSize: boolean;
  frontCoverWidthCm: number;
  frontCoverHeightCm: number;
  backCoverWidthCm: number;
  backCoverHeightCm: number;

  // Layout & typography
  layout: LayoutMode;
  photoRatio: number; // 40 to 72 (%)
  photoPaddingMm: number; // 0 to 12 mm
  photoRadiusPx: number; // 0, 6, 12
  fontStyle: FontStyle;

  // Calendar content
  year: number;
  startOnMonday: boolean;
  showHolidays: boolean;
  coverTitle: string;
  coverSubtitle: string;
  brandFooter: string;
  accentColor: string;

  // Physical materials
  bindingStyle: BindingStyle;
  wallBindingStyle: WallBindingStyle;
  wireColorId: string;
  standColorId: string;
  paperThemeId: string;

  // Studio viewport settings
  cameraAngle: CameraAngle;
  backdropId: string;
  showRulers: boolean;
}
