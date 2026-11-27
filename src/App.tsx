import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Download,
  FileImage,
  Ruler,
  Save,
  Square,
} from 'lucide-react';
import { Calendar3DViewer, type Calendar3DViewerHandle } from './components/Calendar3DViewer';
import { CalendarMockup } from './components/CalendarMockup';
import { InspectorPanel } from './components/InspectorPanel';
import { JobListView } from './components/JobListView';
import { OverviewGrid } from './components/OverviewGrid';
import { PrintSpecSheet } from './components/PrintSpecSheet';
import { SaveJobModal } from './components/SaveJobModal';
import {
  UploadPreviewModal,
  type MappedUploadAssignment,
} from './components/UploadPreviewModal';
import {
  cmToPx300Dpi,
  createInitialSheets,
  getSheetDimensions,
  getSheetTabLabel,
  INITIAL_CONFIG,
  PAGE_ROLE_OPTIONS,
  resizeSheetsPreservingEdits,
  SAMPLE_PHOTOS,
  STUDIO_BACKDROPS,
} from './data/calendarData';
import {
  type AppUser,
  fetchCurrentSessionUser,
  loginWithCredentials,
  logoutSession,
} from './services/authService';
import {
  createMockupJob,
  deleteMockupJob,
  duplicateMockupJob,
  loadJobSheets,
  subscribeUserJobs,
  updateMockupJobFull,
  updateMockupJobMetadata,
} from './services/jobService';
import type {
  CalendarConfig,
  CalendarSheet,
  CalendarType,
  CameraAngle,
  ImageAdjustments,
  InspectorTab,
  JobStatus,
  MockupJobRecord,
  PageConfig,
  PrintSides,
  SheetSide,
  SizePreset,
  StagedUploadItem,
  WorkspaceView,
} from './types/calendar';
import {
  exportFlatPrintPng,
  exportStudioMockupPng,
  triggerDataUrlDownload,
} from './utils/exportMockup';
import { readImageFileWithMeta } from './utils/imageCompression';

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

  // Auth & Job List (Database CRUD) state
  const [user, setUser] = useState<AppUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [jobs, setJobs] = useState<MockupJobRecord[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeJobTitle, setActiveJobTitle] = useState<string>('');
  const [activeJobClient, setActiveJobClient] = useState<string>('');
  const [activeJobNotes, setActiveJobNotes] = useState<string>('');
  const [activeJobStatus, setActiveJobStatus] = useState<JobStatus>('draft');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveModalMode, setSaveModalMode] = useState<'create' | 'update'>('create');
  const [isSavingJob, setIsSavingJob] = useState(false);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  // Batch Upload Per-Page Preview state
  const [stagedUploads, setStagedUploads] = useState<StagedUploadItem[]>([]);
  const [uploadPreviewOpen, setUploadPreviewOpen] = useState(false);

  const viewer3dRef = useRef<Calendar3DViewerHandle | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  useEffect(() => {
    let mounted = true;
    fetchCurrentSessionUser()
      .then((sessionUser) => {
        if (mounted) {
          setUser(sessionUser);
          setAuthLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setUser(null);
          setAuthLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setJobs([]);
      setJobsLoading(false);
      return;
    }
    setJobsLoading(true);
    const unsub = subscribeUserJobs(
      user.uid,
      (list) => {
        setJobs(list);
        setJobsLoading(false);
      },
      () => {
        setJobsLoading(false);
      }
    );
    return () => unsub();
  }, [user]);

  const handleSignIn = useCallback(
    async (username: string, password: string) => {
      const loggedInUser = await loginWithCredentials(username, password);
      setUser(loggedInUser);
      showNotice(`Berhasil masuk sebagai ${loggedInUser.displayName}.`);
    },
    [showNotice]
  );

  const handleSignOut = useCallback(async () => {
    await logoutSession();
    setUser(null);
    setJobs([]);
    setActiveJobId(null);
    setActiveJobTitle('');
    setActiveJobClient('');
    setActiveJobNotes('');
    setActiveJobStatus('draft');
    showNotice('Berhasil keluar dari akun.');
  }, [showNotice]);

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
  // Spread-based view:
  // - Cover Depan (sheet 0, front): Front shows Sheet 0 Front, Back has NO paper (only stand).
  // - Hal 1-2..11-12 (sheet i): Front incline shows Sheet i Front, Back incline shows Sheet i-1 Back (or Sheet i Back when side='back' is selected).
  // - Cover Belakang (last sheet, side='back'): Front incline has NO paper (all sheets flipped to back!), Back incline shows Last Sheet Back.
  const isAllFlippedToBack =
    isDouble && sheets.length >= 2 && safeSheetIdx === sheets.length - 1 && effectiveSide === 'back';
  const hasFrontSheetOnStand = !isAllFlippedToBack;
  const hasFlippedSheetsOnBack = safeSheetIdx > 0 || effectiveSide === 'back';

  const frontDisplaySheetIdx = safeSheetIdx;
  const backDisplaySheetIdx =
    effectiveSide === 'back' ? safeSheetIdx : Math.max(0, safeSheetIdx - 1);

  const frontDisplayPage: PageConfig = activeSheet.front;
  const backDisplayPage: PageConfig | null =
    !hasFlippedSheetsOnBack || !isDouble
      ? null
      : effectiveSide === 'back'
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

  const handleChangeCalendarType = useCallback(
    (nextType: CalendarType) => {
      if (nextType === config.calendarType) return;
      if (nextType === 'wall') {
        setConfig((prev) => ({
          ...prev,
          calendarType: 'wall',
          presetId: 'wall-a3',
          widthCm: 32,
          heightCm: 48,
          frontCoverWidthCm: 32,
          frontCoverHeightCm: 42,
          backCoverWidthCm: 32,
          backCoverHeightCm: 48,
          layout: 'top-photo',
          printSides: 'single',
          cameraAngle: 'front',
          coverTitle: prev.coverTitle.replace('Kalender Meja', 'Kalender Dinding'),
        }));
        setActiveSide('front');
        window.setTimeout(() => {
          viewer3dRef.current?.setCameraPreset('front');
        }, 50);
        showNotice('Mode Kalender Dinding (32 × 48 cm) aktif. Semua foto Anda tetap tersimpan.');
      } else {
        setConfig((prev) => ({
          ...prev,
          calendarType: 'desk',
          presetId: 'a5-landscape',
          widthCm: 21,
          heightCm: 15,
          standBaseCm: 2.2,
          frontCoverWidthCm: 21,
          frontCoverHeightCm: 12,
          backCoverWidthCm: 21,
          backCoverHeightCm: 15,
          layout: 'split-left',
          cameraAngle: 'left-34',
          coverTitle: prev.coverTitle.replace('Kalender Dinding', 'Kalender Meja'),
        }));
        window.setTimeout(() => {
          viewer3dRef.current?.setCameraPreset('left-34');
        }, 50);
        showNotice('Mode Kalender Meja (21 × 15 cm) aktif.');
      }
    },
    [config.calendarType, showNotice]
  );

  const handleSelectPreset = useCallback((preset: SizePreset) => {
    setConfig((prev) => ({
      ...prev,
      presetId: preset.id,
      widthCm: preset.widthCm,
      heightCm: preset.heightCm,
      standBaseCm: preset.standBaseCm || prev.standBaseCm,
      layout: preset.recommendedLayout,
      ...(prev.customCoverSize
        ? {}
        : {
            frontCoverWidthCm: preset.widthCm,
            frontCoverHeightCm: Math.max(
              prev.calendarType === 'wall' ? 12 : 6,
              Number((preset.heightCm - (prev.calendarType === 'wall' ? 6 : 3)).toFixed(1))
            ),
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

      Promise.all(files.map((file) => readImageFileWithMeta(file))).then((loaded) => {
        const valid = loaded.filter((item): item is StagedUploadItem => item !== null);
        if (valid.length === 0) return;
        setStagedUploads(valid);
        setUploadPreviewOpen(true);
      });
    },
    []
  );

  const handleApplyStagedUploads = useCallback(
    (assignments: MappedUploadAssignment[]) => {
      if (assignments.length === 0) {
        setUploadPreviewOpen(false);
        setStagedUploads([]);
        return;
      }

      setSheets((prev) => {
        const next = prev.map((s) => ({
          ...s,
          front: { ...s.front, image: { ...s.front.image } },
          back: { ...s.back, image: { ...s.back.image } },
        }));

        for (const a of assignments) {
          if (!next[a.sheetIdx]) continue;
          next[a.sheetIdx][a.side].image = {
            ...next[a.sheetIdx][a.side].image,
            src: a.item.src,
            fileName: a.item.fileName,
            naturalWidth: a.item.naturalWidth,
            naturalHeight: a.item.naturalHeight,
            offsetX: 0,
            offsetY: 0,
            zoom: 1,
            rotation: 0,
          };
        }
        return next;
      });

      const first = assignments[0];
      setActiveSheetIndex(first.sheetIdx);
      setActiveSide(first.side);
      setUploadPreviewOpen(false);
      setStagedUploads([]);
      showNotice(
        `${assignments.length} file berhasil dipasang (mulai dari Hal ${first.sheetIdx + 1}${isDouble ? (first.side === 'front' ? 'A' : 'B') : ''}).`
      );
    },
    [isDouble, showNotice]
  );

  const handleUploadFileToSlot = useCallback(
    (sheetIdx: number, side: SheetSide, file: File) => {
      void readImageFileWithMeta(file).then((parsed) => {
        if (!parsed) return;
        setSheets((prev) =>
          prev.map((sheet, idx) => {
            if (idx !== sheetIdx) return sheet;
            const target = sheet[side];
            return {
              ...sheet,
              [side]: {
                ...target,
                image: {
                  ...target.image,
                  src: parsed.src,
                  fileName: parsed.fileName,
                  naturalWidth: parsed.naturalWidth,
                  naturalHeight: parsed.naturalHeight,
                  offsetX: 0,
                  offsetY: 0,
                  zoom: 1,
                  rotation: 0,
                },
              },
            };
          })
        );
        setActiveSheetIndex(sheetIdx);
        setActiveSide(side);
        if (config.previewMode === '3d' && workspaceView === 'studio') {
          const targetAngle: CameraAngle = side === 'back' ? 'back' : config.calendarType === 'wall' ? 'front' : 'left-34';
          setConfig((prev) => ({ ...prev, cameraAngle: targetAngle }));
          viewer3dRef.current?.setCameraPreset(targetAngle);
        }
        showNotice(
          `File "${parsed.fileName}" dipasang ke Hal ${sheetIdx + 1}${isDouble ? (side === 'front' ? 'A (Depan)' : 'B (Belakang)') : ''}.`
        );
      });
    },
    [config.calendarType, config.previewMode, isDouble, showNotice, workspaceView]
  );

  const handleSelectSheetAndSide = useCallback(
    (sheetIdx: number, side: SheetSide) => {
      if (sheetIdx < 0 || sheetIdx >= sheets.length) return;
      const targetSide: SheetSide = isDouble ? side : 'front';
      setActiveSheetIndex(sheetIdx);
      setActiveSide(targetSide);
      if (config.previewMode === '3d' && workspaceView === 'studio') {
        const targetAngle: CameraAngle =
          targetSide === 'back' ? 'back' : config.calendarType === 'wall' ? 'front' : 'left-34';
        setConfig((prev) => ({ ...prev, cameraAngle: targetAngle }));
        viewer3dRef.current?.setCameraPreset(targetAngle);
      }
    },
    [config.calendarType, config.previewMode, isDouble, sheets.length, workspaceView]
  );

  const handleOpenSaveModal = useCallback(
    (requestedMode?: 'create' | 'update') => {
      if (requestedMode) {
        setSaveModalMode(requestedMode);
      } else if (activeJobId && activeJobStatus !== 'done') {
        setSaveModalMode('update');
      } else {
        setSaveModalMode('create');
      }
      setSaveModalOpen(true);
    },
    [activeJobId, activeJobStatus]
  );

  const handleSubmitSaveJob = useCallback(
    async (meta: { title: string; clientName: string; notes: string; status: JobStatus }) => {
      if (!user) return;
      setIsSavingJob(true);
      try {
        let thumbnailOverride: string | undefined;
        if (workspaceView === 'studio' && config.previewMode === '3d' && viewer3dRef.current) {
          const snap = viewer3dRef.current.capturePng();
          if (snap) thumbnailOverride = snap;
        }

        if (saveModalMode === 'update' && activeJobId && activeJobStatus !== 'done') {
          await updateMockupJobFull(user.uid, activeJobId, {
            ...meta,
            config,
            sheets,
            thumbnailOverride,
          });
          setActiveJobTitle(meta.title);
          setActiveJobClient(meta.clientName);
          setActiveJobNotes(meta.notes);
          setActiveJobStatus(meta.status);
          showNotice(`Perubahan project "${meta.title}" berhasil disimpan.`);
        } else {
          const newId = await createMockupJob(user.uid, {
            ...meta,
            config,
            sheets,
            thumbnailOverride,
          });
          setActiveJobId(newId);
          setActiveJobTitle(meta.title);
          setActiveJobClient(meta.clientName);
          setActiveJobNotes(meta.notes);
          setActiveJobStatus(meta.status === 'done' ? 'printing' : meta.status);
          showNotice(`Project "${meta.title}" tersimpan di Job List.`);
        }
        setSaveModalOpen(false);
      } finally {
        setIsSavingJob(false);
      }
    },
    [
      activeJobId,
      activeJobStatus,
      config,
      saveModalMode,
      sheets,
      showNotice,
      user,
      workspaceView,
    ]
  );

  const handleOpenJob = useCallback(
    async (job: MockupJobRecord) => {
      if (!user) return;
      setBusyJobId(job.id);
      try {
        const loadedSheets = await loadJobSheets(user.uid, job.id);
        const safeSheets =
          loadedSheets.length > 0
            ? loadedSheets
            : createInitialSheets(job.config.sheetCount, job.config.printSides);
        setConfig(job.config);
        setSheets(safeSheets);
        setActiveSheetIndex(0);
        setActiveSide('front');
        setActiveJobId(job.id);
        setActiveJobTitle(job.title);
        setActiveJobClient(job.clientName);
        setActiveJobNotes(job.notes);
        setActiveJobStatus(job.status);
        setWorkspaceView('studio');
        window.setTimeout(() => {
          viewer3dRef.current?.setCameraPreset(
            job.config.cameraAngle || (job.config.calendarType === 'wall' ? 'front' : 'left-34')
          );
        }, 80);
        showNotice(`Project "${job.title}" dibuka di Studio.`);
      } finally {
        setBusyJobId(null);
      }
    },
    [showNotice, user]
  );

  const handleCreateBlankProject = useCallback(() => {
    setConfig(INITIAL_CONFIG);
    setSheets(createInitialSheets(INITIAL_CONFIG.sheetCount, INITIAL_CONFIG.printSides));
    setActiveSheetIndex(0);
    setActiveSide('front');
    setActiveJobId(null);
    setActiveJobTitle('');
    setActiveJobClient('');
    setActiveJobNotes('');
    setActiveJobStatus('draft');
    setWorkspaceView('studio');
    window.setTimeout(() => {
      viewer3dRef.current?.setCameraPreset('left-34');
    }, 80);
    showNotice('Memulai project mockup baru di Studio.');
  }, [showNotice]);

  const handleUpdateJobMetadata = useCallback(
    async (
      jobId: string,
      patch: { title: string; clientName: string; notes: string; status: JobStatus }
    ) => {
      setBusyJobId(jobId);
      try {
        await updateMockupJobMetadata(jobId, patch);
        if (activeJobId === jobId) {
          setActiveJobTitle(patch.title);
          setActiveJobClient(patch.clientName);
          setActiveJobNotes(patch.notes);
          setActiveJobStatus(patch.status);
        }
        showNotice(`Informasi project "${patch.title}" diperbarui.`);
      } finally {
        setBusyJobId(null);
      }
    },
    [activeJobId, showNotice]
  );

  const handleDuplicateJob = useCallback(
    async (job: MockupJobRecord) => {
      if (!user) return;
      setBusyJobId(job.id);
      try {
        await duplicateMockupJob(user.uid, job);
        showNotice(`Salinan "${job.title}" dibuat sebagai Draft.`);
      } finally {
        setBusyJobId(null);
      }
    },
    [showNotice, user]
  );

  const handleDeleteJob = useCallback(
    async (job: MockupJobRecord) => {
      if (!user) return;
      setBusyJobId(job.id);
      try {
        await deleteMockupJob(user.uid, job.id);
        if (activeJobId === job.id) {
          setActiveJobId(null);
          setActiveJobTitle('');
          setActiveJobClient('');
          setActiveJobNotes('');
          setActiveJobStatus('draft');
        }
        showNotice(`Project "${job.title}" dihapus dari Job List.`);
      } finally {
        setBusyJobId(null);
      }
    },
    [activeJobId, showNotice, user]
  );

  // Flip physically to another sheet with 3D double-sided curved flip animation
  const handleSelectSheetWithFlip = useCallback(
    (nextIdx: number, forcedDir?: 1 | -1) => {
      if (nextIdx < 0 || nextIdx >= sheets.length) return;
      const isLastBackCover = isDouble && sheets.length >= 2 && nextIdx === sheets.length - 1;
      const targetSide: SheetSide = isLastBackCover ? 'back' : 'front';
      if (nextIdx === safeSheetIdx && effectiveSide === targetSide) return;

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
        const targetAngle: CameraAngle =
          targetSide === 'back' ? 'back' : config.calendarType === 'wall' ? 'front' : 'left-34';
        setConfig((prev) => ({ ...prev, cameraAngle: targetAngle }));
        viewer3dRef.current?.setCameraPreset(targetAngle);
      }
      setActiveSheetIndex(nextIdx);
      setActiveSide(targetSide);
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

        <nav className="flex items-center gap-5 sm:gap-6 text-[13px] font-medium overflow-x-auto">
          {(
            [
              { id: 'studio', label: 'Studio Mockup' },
              { id: 'overview', label: 'Semua Lembar' },
              { id: 'specs', label: 'Spesifikasi Cetak' },
              {
                id: 'jobs',
                label: jobs.length > 0 ? `Job List (${jobs.length})` : 'Job List',
              },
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

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenSaveModal()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#E2E5EC] rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden md:inline">
              {activeJobId && activeJobStatus !== 'done' ? 'Simpan Perubahan' : 'Simpan Job'}
            </span>
            <span className="md:hidden">Simpan</span>
          </button>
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
              sheets={sheets}
              activeSheetIndex={safeSheetIdx}
              activePage={activePage}
              activeSheetNumber={activeSheet.sheetNumber}
              activeSheetDims={activeSheetDims}
              activeSide={effectiveSide}
              onChangeCalendarType={handleChangeCalendarType}
              onSelectSide={handleSelectSide}
              onSelectSheetAndSide={handleSelectSheetAndSide}
              onUploadFileToSlot={handleUploadFileToSlot}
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
              style={
                !is3D && !backdrop.isTransparent
                  ? {
                      background:
                        config.calendarType === 'wall'
                          ? `linear-gradient(180deg, ${backdrop.exportTopHex} 0%, ${backdrop.exportBottomHex} 100%)`
                          : backdrop.bgCss,
                    }
                  : undefined
              }
            >
              {/* Quiet unboxed metadata line */}
              <div
                className={`pointer-events-none absolute top-4 left-5 z-10 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs ${
                  backdrop.isDark ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                {activeJobTitle && (
                  <>
                    <span className="font-bold max-w-[200px] truncate">{activeJobTitle}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-semibold">
                  {config.calendarType === 'wall' ? 'Kalender Dinding' : 'Kalender Meja'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium">
                  Hal {activeSheet.sheetNumber}/{sheets.length} · {activeSheetDims.categoryLabel}{' '}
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
                  hasFrontSheet={hasFrontSheetOnStand}
                  hasBackSheet={hasFlippedSheetsOnBack}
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
                  const shortTag = getSheetTabLabel(idx, sheets.length, config.printSides);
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

      {workspaceView === 'jobs' && (
        <main className="flex-1">
          {notice && (
            <div className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-lg bg-[#18181B] text-white text-xs font-medium shadow-lg">
              {notice}
            </div>
          )}
          <JobListView
            user={user}
            authLoading={authLoading}
            jobs={jobs}
            jobsLoading={jobsLoading}
            activeJobId={activeJobId}
            busyJobId={busyJobId}
            onSignIn={handleSignIn}
            onSignOut={() => void handleSignOut()}
            onOpenJob={(job) => void handleOpenJob(job)}
            onCreateBlankProject={handleCreateBlankProject}
            onSaveCurrentAsNew={() => handleOpenSaveModal('create')}
            onUpdateJobMetadata={handleUpdateJobMetadata}
            onDuplicateJob={handleDuplicateJob}
            onDeleteJob={handleDeleteJob}
          />
        </main>
      )}

      {/* Interactive Per-Page Upload Preview Modal */}
      <UploadPreviewModal
        isOpen={uploadPreviewOpen}
        items={stagedUploads}
        config={config}
        sheets={sheets}
        activeSheetIndex={safeSheetIdx}
        activeSide={effectiveSide}
        onUpdateItems={setStagedUploads}
        onCancel={() => {
          setUploadPreviewOpen(false);
          setStagedUploads([]);
        }}
        onApply={handleApplyStagedUploads}
      />

      {/* Save / Update Job List Modal */}
      <SaveJobModal
        isOpen={saveModalOpen}
        mode={saveModalMode}
        user={user}
        authLoading={authLoading}
        initialTitle={
          saveModalMode === 'update'
            ? activeJobTitle
            : activeJobTitle
              ? `${activeJobTitle} (Revisi)`
              : `${config.calendarType === 'wall' ? 'Kalender Dinding' : 'Kalender Meja'} ${config.year}`
        }
        initialClientName={activeJobClient}
        initialNotes={activeJobNotes}
        initialStatus={saveModalMode === 'update' ? activeJobStatus : 'draft'}
        config={config}
        sheets={sheets}
        isSaving={isSavingJob}
        onSignIn={handleSignIn}
        onClose={() => setSaveModalOpen(false)}
        onSubmit={(meta) => void handleSubmitSaveJob(meta)}
      />
    </div>
  );
}
