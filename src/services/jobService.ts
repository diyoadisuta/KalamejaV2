import type {
  CalendarConfig,
  CalendarSheet,
  ImageAdjustments,
  JobStatus,
  MockupJobRecord,
  PageConfig,
} from '../types/calendar';
import { compressImageSrcForStorage, generateJobThumbnail } from '../utils/imageCompression';
import { getAuthHeaders } from './authService';

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function clampString(val: unknown, maxLen: number): string {
  const s = typeof val === 'string' ? val : '';
  return s.slice(0, maxLen);
}

function sanitizeCalendarConfig(cfg: CalendarConfig): CalendarConfig {
  return {
    calendarType: cfg.calendarType === 'wall' ? 'wall' : 'desk',
    designMode: cfg.designMode === 'ready-artwork' ? 'ready-artwork' : 'builder',
    previewMode: cfg.previewMode === '2d' ? '2d' : '3d',
    printSides: cfg.printSides === 'double' ? 'double' : 'single',
    sheetCount: Math.round(clampNumber(cfg.sheetCount, 1, 16)),
    presetId: clampString(cfg.presetId || 'custom', 40) as CalendarConfig['presetId'],
    widthCm: Number(clampNumber(cfg.widthCm, 8, 100).toFixed(2)),
    heightCm: Number(clampNumber(cfg.heightCm, 6, 120).toFixed(2)),
    standBaseCm: Number(clampNumber(cfg.standBaseCm, 0, 10).toFixed(2)),
    customCoverSize: Boolean(cfg.customCoverSize),
    frontCoverWidthCm: Number(clampNumber(cfg.frontCoverWidthCm, 6, 100).toFixed(2)),
    frontCoverHeightCm: Number(clampNumber(cfg.frontCoverHeightCm, 6, 120).toFixed(2)),
    backCoverWidthCm: Number(clampNumber(cfg.backCoverWidthCm, 6, 100).toFixed(2)),
    backCoverHeightCm: Number(clampNumber(cfg.backCoverHeightCm, 6, 120).toFixed(2)),
    layout: (['split-left', 'split-right', 'top-photo', 'full-bleed'].includes(cfg.layout)
      ? cfg.layout
      : 'split-left') as CalendarConfig['layout'],
    photoRatio: Number(clampNumber(cfg.photoRatio, 30, 80).toFixed(1)),
    photoPaddingMm: Number(clampNumber(cfg.photoPaddingMm, 0, 20).toFixed(1)),
    photoRadiusPx: Number(clampNumber(cfg.photoRadiusPx, 0, 32).toFixed(1)),
    fontStyle: (['modern', 'editorial', 'mono'].includes(cfg.fontStyle)
      ? cfg.fontStyle
      : 'modern') as CalendarConfig['fontStyle'],
    year: Math.round(clampNumber(cfg.year, 2020, 2050)),
    startOnMonday: Boolean(cfg.startOnMonday),
    showHolidays: Boolean(cfg.showHolidays),
    coverTitle: clampString(cfg.coverTitle, 120),
    coverSubtitle: clampString(cfg.coverSubtitle, 160),
    brandFooter: clampString(cfg.brandFooter, 120),
    accentColor: clampString(cfg.accentColor || '#1E3A8A', 20),
    bindingStyle: (['wire-o', 'wood-block', 'tent-fold'].includes(cfg.bindingStyle)
      ? cfg.bindingStyle
      : 'wire-o') as CalendarConfig['bindingStyle'],
    wallBindingStyle: (['spiral-hanger', 'klep-seng', 'mata-ayam'].includes(cfg.wallBindingStyle)
      ? cfg.wallBindingStyle
      : 'spiral-hanger') as CalendarConfig['wallBindingStyle'],
    wireColorId: clampString(cfg.wireColorId || 'matte-black', 40),
    standColorId: clampString(cfg.standColorId || 'linen-dark', 40),
    paperThemeId: clampString(cfg.paperThemeId || 'ivory-studio', 40),
    cameraAngle: (['front', 'left-34', 'right-34', 'back', 'top', 'flat'].includes(cfg.cameraAngle)
      ? cfg.cameraAngle
      : 'left-34') as CalendarConfig['cameraAngle'],
    backdropId: clampString(cfg.backdropId || 'studio-light', 40),
    showRulers: Boolean(cfg.showRulers),
  };
}

async function sanitizeImageAdjustments(img: ImageAdjustments): Promise<Record<string, unknown>> {
  const compressedSrc = await compressImageSrcForStorage(img.src, 340000, 1280);
  const clean: Record<string, unknown> = {
    src: compressedSrc,
    fit: img.fit === 'contain' ? 'contain' : 'cover',
    zoom: Number(clampNumber(img.zoom, 0.5, 2.5).toFixed(3)),
    offsetX: Number(clampNumber(img.offsetX, -100, 100).toFixed(2)),
    offsetY: Number(clampNumber(img.offsetY, -100, 100).toFixed(2)),
    rotation: Number(clampNumber(img.rotation, -180, 180).toFixed(1)),
    flipX: Boolean(img.flipX),
    brightness: Number(clampNumber(img.brightness, 60, 140).toFixed(1)),
    contrast: Number(clampNumber(img.contrast, 60, 140).toFixed(1)),
    saturation: Number(clampNumber(img.saturation, 0, 160).toFixed(1)),
    filterPreset: ['none', 'warm', 'mono', 'muted', 'crisp'].includes(img.filterPreset)
      ? img.filterPreset
      : 'none',
  };
  if (typeof img.fileName === 'string' && img.fileName.trim().length > 0) {
    clean.fileName = clampString(img.fileName.trim(), 180);
  }
  if (typeof img.naturalWidth === 'number' && Number.isFinite(img.naturalWidth)) {
    clean.naturalWidth = Math.round(clampNumber(img.naturalWidth, 0, 20000));
  }
  if (typeof img.naturalHeight === 'number' && Number.isFinite(img.naturalHeight)) {
    clean.naturalHeight = Math.round(clampNumber(img.naturalHeight, 0, 20000));
  }
  return clean;
}

async function sanitizePageFace(face: PageConfig, fallbackId: string): Promise<Record<string, unknown>> {
  const safeId = clampString(face.id || fallbackId, 128).replace(/[^a-zA-Z0-9_-]/g, '_') || fallbackId;
  return {
    id: safeId,
    monthIndex: Math.round(clampNumber(face.monthIndex, -2, 11)),
    label: clampString(face.label, 80),
    shortLabel: clampString(face.shortLabel, 40),
    caption: clampString(face.caption, 160),
    image: await sanitizeImageAdjustments(face.image),
  };
}

function buildDimensionsLabel(cfg: CalendarConfig): string {
  const base = `${cfg.widthCm} × ${cfg.heightCm} cm`;
  if (cfg.customCoverSize) {
    return clampString(`${base} (Cover ${cfg.frontCoverWidthCm}×${cfg.frontCoverHeightCm})`, 60);
  }
  return clampString(base, 60);
}

export interface SaveJobInput {
  title: string;
  clientName: string;
  notes: string;
  status: JobStatus;
  config: CalendarConfig;
  sheets: CalendarSheet[];
  thumbnailOverride?: string;
}

type JobsListener = (jobs: MockupJobRecord[]) => void;
const listeners = new Set<JobsListener>();

async function notifyListeners(): Promise<void> {
  try {
    const list = await fetchUserJobs();
    for (const cb of listeners) {
      cb(list);
    }
  } catch {
    // ignore listener refresh errors
  }
}

export async function fetchUserJobs(): Promise<MockupJobRecord[]> {
  const res = await fetch('/api/jobs', {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = (await res.json().catch(() => ({}))) as {
    jobs?: MockupJobRecord[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal memuat daftar project.');
  }
  return Array.isArray(data.jobs) ? data.jobs : [];
}

export function subscribeUserJobs(
  _uid: string,
  onJobs: (jobs: MockupJobRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  listeners.add(onJobs);

  fetchUserJobs()
    .then((jobs) => {
      onJobs(jobs);
    })
    .catch((err) => {
      if (onError) onError(err instanceof Error ? err : new Error(String(err)));
    });

  return () => {
    listeners.delete(onJobs);
  };
}

export async function loadJobSheets(_uid: string, jobId: string): Promise<CalendarSheet[]> {
  const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/sheets`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = (await res.json().catch(() => ({}))) as {
    sheets?: CalendarSheet[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal memuat lembar kalender.');
  }
  const sheets = Array.isArray(data.sheets) ? data.sheets : [];
  sheets.sort((a, b) => a.sheetNumber - b.sheetNumber);
  return sheets;
}

export async function createMockupJob(_uid: string, input: SaveJobInput): Promise<string> {
  const cleanConfig = sanitizeCalendarConfig(input.config);
  const rawThumb = input.thumbnailOverride || input.sheets[0]?.front?.image?.src || '';
  const thumbnail = await generateJobThumbnail(rawThumb);
  const safeStatus: JobStatus = input.status === 'done' ? 'printing' : input.status;
  const cleanTitle = clampString(input.title.trim() || 'Project Mockup Baru', 120);

  const sanitizedSheets = await Promise.all(
    input.sheets.slice(0, 16).map(async (sheet, idx) => ({
      id: `sheet_${idx + 1}`,
      sheetNumber: idx + 1,
      front: await sanitizePageFace(sheet.front, `s${idx + 1}_front`),
      back: await sanitizePageFace(sheet.back, `s${idx + 1}_back`),
    }))
  );

  const res = await fetch('/api/jobs', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      title: cleanTitle,
      clientName: clampString(input.clientName.trim(), 120),
      notes: clampString(input.notes.trim(), 600),
      status: safeStatus,
      dimensionsLabel: buildDimensionsLabel(cleanConfig),
      thumbnail,
      config: cleanConfig,
      sheets: sanitizedSheets,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as { jobId?: string; error?: string };
  if (!res.ok || !data.jobId) {
    throw new Error(data.error || 'Gagal menyimpan project baru.');
  }

  await notifyListeners();
  return data.jobId;
}

export async function updateMockupJobFull(
  _uid: string,
  jobId: string,
  input: SaveJobInput
): Promise<void> {
  const cleanConfig = sanitizeCalendarConfig(input.config);
  const rawThumb = input.thumbnailOverride || input.sheets[0]?.front?.image?.src || '';
  const thumbnail = await generateJobThumbnail(rawThumb);
  const cleanTitle = clampString(input.title.trim() || 'Project Mockup', 120);

  const sanitizedSheets = await Promise.all(
    input.sheets.slice(0, 16).map(async (sheet, idx) => ({
      id: `sheet_${idx + 1}`,
      sheetNumber: idx + 1,
      front: await sanitizePageFace(sheet.front, `s${idx + 1}_front`),
      back: await sanitizePageFace(sheet.back, `s${idx + 1}_back`),
    }))
  );

  const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      title: cleanTitle,
      clientName: clampString(input.clientName.trim(), 120),
      notes: clampString(input.notes.trim(), 600),
      status: input.status,
      dimensionsLabel: buildDimensionsLabel(cleanConfig),
      thumbnail,
      config: cleanConfig,
      sheets: sanitizedSheets,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal memperbarui project.');
  }

  await notifyListeners();
}

export async function updateMockupJobMetadata(
  jobId: string,
  patch: { title: string; clientName: string; notes: string; status: JobStatus }
): Promise<void> {
  const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/metadata`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      title: clampString(patch.title.trim() || 'Project Mockup', 120),
      clientName: clampString(patch.clientName.trim(), 120),
      notes: clampString(patch.notes.trim(), 600),
      status: patch.status,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal memperbarui informasi project.');
  }

  await notifyListeners();
}

export async function duplicateMockupJob(uid: string, source: MockupJobRecord): Promise<string> {
  const sheets = await loadJobSheets(uid, source.id);
  const copyTitle = clampString(`${source.title} (Salinan)`, 120);
  return createMockupJob(uid, {
    title: copyTitle,
    clientName: source.clientName,
    notes: source.notes,
    status: 'draft',
    config: source.config,
    sheets,
    thumbnailOverride: source.thumbnail,
  });
}

export async function deleteMockupJob(_uid: string, jobId: string): Promise<void> {
  const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menghapus project.');
  }
  await notifyListeners();
}
