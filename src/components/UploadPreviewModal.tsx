import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ImagePlus,
  Trash2,
  X,
} from 'lucide-react';
import { getSheetDimensions, getSlotPageTag } from '../data/calendarData';
import type {
  CalendarConfig,
  CalendarSheet,
  SheetSide,
  StagedUploadItem,
} from '../types/calendar';
import { formatFileSize, readImageFileWithMeta } from '../utils/imageCompression';

export interface MappedUploadAssignment {
  sheetIdx: number;
  side: SheetSide;
  item: StagedUploadItem;
}

interface UploadPreviewModalProps {
  isOpen: boolean;
  items: StagedUploadItem[];
  config: CalendarConfig;
  sheets: CalendarSheet[];
  activeSheetIndex: number;
  activeSide: SheetSide;
  onUpdateItems: (items: StagedUploadItem[]) => void;
  onCancel: () => void;
  onApply: (assignments: MappedUploadAssignment[]) => void;
}

interface TargetSlot {
  sheetIdx: number;
  sheetNumber: number;
  side: SheetSide;
  pageTag: string;
  roleLabel: string;
  dimsLabel: string;
}

export const UploadPreviewModal: React.FC<UploadPreviewModalProps> = ({
  isOpen,
  items,
  config,
  sheets,
  activeSheetIndex,
  activeSide,
  onUpdateItems,
  onCancel,
  onApply,
}) => {
  const [startFrom, setStartFrom] = useState<'first' | 'active'>('first');
  const [isAdding, setIsAdding] = useState(false);
  const addInputRef = useRef<HTMLInputElement | null>(null);

  const isDouble = config.printSides === 'double';

  const targetSlots = useMemo<TargetSlot[]>(() => {
    const startIdx = startFrom === 'first' ? 0 : Math.min(activeSheetIndex, sheets.length - 1);
    const startSide: SheetSide = startFrom === 'first' ? 'front' : activeSide;

    const slots: TargetSlot[] = [];
    for (let i = startIdx; i < sheets.length; i++) {
      const sheet = sheets[i];
      const dims = getSheetDimensions(config, i, sheets.length);
      const dimsLabel = `${dims.widthCm}×${dims.heightCm} cm`;

      const pushSlot = (side: SheetSide) => {
        const page = side === 'front' ? sheet.front : sheet.back;
        const pageTag = getSlotPageTag(i, sheets.length, side, config.printSides);
        slots.push({
          sheetIdx: i,
          sheetNumber: sheet.sheetNumber,
          side,
          pageTag,
          roleLabel:
            i === 0 && side === 'front'
              ? 'Cover Depan'
              : sheets.length >= 2 && i === sheets.length - 1 && side === 'back'
                ? 'Cover Belakang'
                : page.label,
          dimsLabel,
        });
      };

      if (i === startIdx && startSide === 'back' && isDouble) {
        pushSlot('back');
      } else {
        pushSlot('front');
        if (isDouble) pushSlot('back');
      }
    }
    return slots;
  }, [activeSheetIndex, activeSide, config, isDouble, sheets, startFrom]);

  if (!isOpen) return null;

  const moveItem = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(nextIdx, 0, moved);
    onUpdateItems(next);
  };

  const removeItem = (id: string) => {
    const next = items.filter((item) => item.id !== id);
    if (next.length === 0) {
      onCancel();
      return;
    }
    onUpdateItems(next);
  };

  const handleAddMoreFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIsAdding(true);
    try {
      const parsed = await Promise.all(Array.from(fileList).map((f) => readImageFileWithMeta(f)));
      const valid = parsed.filter((x): x is StagedUploadItem => x !== null);
      if (valid.length > 0) {
        onUpdateItems([...items, ...valid]);
      }
    } finally {
      setIsAdding(false);
    }
  };

  const applicableCount = Math.min(items.length, targetSlots.length);
  const overflowCount = Math.max(0, items.length - targetSlots.length);

  const handleConfirm = () => {
    const assignments: MappedUploadAssignment[] = [];
    for (let i = 0; i < applicableCount; i++) {
      const slot = targetSlots[i];
      assignments.push({
        sheetIdx: slot.sheetIdx,
        side: slot.side,
        item: items[i],
      });
    }
    onApply(assignments);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Preview File Upload per Halaman"
    >
      <div className="bg-white border border-[#E4E6EB] rounded-2xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-[#18181B]">
              Preview File Upload per Halaman
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Periksa urutan gambar yang akan dipasang ke Hal 1, Hal 2, dan seterusnya sebelum
              diterapkan ke mockup.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup preview upload"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#18181B] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mapping Start Options & Add More */}
        <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#ECEEF2] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-[#52525B]">Mulai pasang dari:</span>
            <div className="inline-flex items-center gap-1 p-0.5 bg-[#E9EDF2] rounded-lg">
              <button
                type="button"
                onClick={() => setStartFrom('first')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  startFrom === 'first'
                    ? 'bg-white text-[#18181B] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#18181B]'
                }`}
              >
                Hal 1 (Cover Depan)
              </button>
              <button
                type="button"
                onClick={() => setStartFrom('active')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  startFrom === 'active'
                    ? 'bg-white text-[#18181B] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#18181B]'
                }`}
              >
                Hal Aktif (Lbr {activeSheetIndex + 1}
                {isDouble ? (activeSide === 'front' ? 'A' : 'B') : ''})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono-num text-[#64748B]">
              {items.length} file · {targetSlots.length} slot tersedia
            </span>
            <button
              type="button"
              disabled={isAdding}
              onClick={() => addInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-[#E2E5EC] rounded-lg hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {isAdding ? 'Memuat...' : 'Tambah File'}
            </button>
            <input
              ref={addInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleAddMoreFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Overflow Warning if more files than slots */}
        {overflowCount > 0 && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-800 shrink-0">
            Ada <strong>{overflowCount} file</strong> melebihi sisa slot halaman kalender. Hanya{' '}
            <strong>{applicableCount} file pertama</strong> yang akan dipasang (atau tambah jumlah
            lembar terlebih dahulu di tab Ukuran).
          </div>
        )}

        {/* Visual Per-Page Preview Grid */}
        <div className="flex-1 overflow-y-auto studio-scroll p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item, idx) => {
              const slot = targetSlots[idx];
              const isOverflow = !slot;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border overflow-hidden flex flex-col transition-colors ${
                    isOverflow
                      ? 'border-amber-200 bg-amber-50/40 opacity-75'
                      : 'border-[#E4E6EB] bg-white'
                  }`}
                >
                  {/* Page Target Header */}
                  <div className="px-3 py-2 border-b border-[#ECEEF2] bg-[#F8FAFC] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      {slot ? (
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold font-mono-num rounded bg-[#18181B] text-white shrink-0">
                            {slot.pageTag}
                          </span>
                          <span className="text-xs font-semibold text-[#18181B] truncate">
                            {slot.roleLabel}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-700">
                          Melebihi slot halaman
                        </span>
                      )}
                    </div>
                    {slot && (
                      <span className="text-[10px] font-mono-num text-[#64748B] shrink-0">
                        {slot.dimsLabel}
                      </span>
                    )}
                  </div>

                  {/* Thumbnail Preview */}
                  <div className="relative aspect-[16/10] bg-[#F1F5F9] overflow-hidden">
                    <img
                      src={item.src}
                      alt={item.fileName}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  {/* File Metadata & Reorder Controls */}
                  <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div
                        className="text-xs font-medium text-[#18181B] truncate"
                        title={item.fileName}
                      >
                        {item.fileName}
                      </div>
                      <div className="text-[11px] font-mono-num text-[#64748B] mt-0.5">
                        {item.naturalWidth > 0
                          ? `${item.naturalWidth} × ${item.naturalHeight} px`
                          : 'Gambar'}{' '}
                        · {formatFileSize(item.sizeBytes)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        title="Pindah lebih awal"
                        className="p-1.5 rounded-md border border-[#E4E6EB] text-[#52525B] hover:text-[#18181B] hover:bg-[#F8FAFC] disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        title="Pindah lebih akhir"
                        className="p-1.5 rounded-md border border-[#E4E6EB] text-[#52525B] hover:text-[#18181B] hover:bg-[#F8FAFC] disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        title="Hapus dari antrean"
                        className="p-1.5 rounded-md border border-[#E4E6EB] text-[#DC2626] hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#ECEEF2] bg-white flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-[#52525B] bg-white border border-[#E2E5EC] rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={applicableCount === 0}
            onClick={handleConfirm}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Pasang {applicableCount} File ke Mockup
          </button>
        </div>
      </div>
    </div>
  );
};
